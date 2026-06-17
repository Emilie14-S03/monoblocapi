import { Router } from "express"
import { hash } from "bcrypt"
import { prisma } from "../db.js"
import { anyAuthGuard, companyGuard, employeeGuard } from "../middleware/authGuard.js"
import upload from "../middleware/upload.js"
import { assertQrCodeApiAvailable, buildComputerQrCodeUrl, fallbackQrCodeSvg } from "../services/qrCode.js"
import { employeeJobOptions, isValidJobGrade } from "../utils/jobOptions.js"
import {
    cleanString,
    formatDateTime,
    getSaltRounds,
    isValidEmail,
    isValidMacAddress,
    normalizeEmail,
    normalizeMacAddress,
    parseOptionalAge,
    setFlash
} from "../utils/forms.js"

const workRouter = Router()

const validateEmployeePayload = (body, { requirePassword = true } = {}) => {
    const age = parseOptionalAge(body.age)
    const data = {
        firstName: cleanString(body.firstName),
        lastName: cleanString(body.lastName),
        email: normalizeEmail(body.email),
        password: body.password || "",
        age,
        gender: cleanString(body.gender),
        jobPosition: cleanString(body.jobPosition),
        jobGrade: cleanString(body.jobGrade)
    }
    const errors = []

    if (data.firstName.length < 2) {
        errors.push("Le prenom doit contenir au moins 2 caracteres.")
    }

    if (data.lastName.length < 2) {
        errors.push("Le nom doit contenir au moins 2 caracteres.")
    }

    if (!isValidEmail(data.email)) {
        errors.push("Le mail de l'employe est invalide.")
    }

    if (requirePassword && data.password.length < 6) {
        errors.push("Le mot de passe doit contenir au moins 6 caracteres.")
    }

    if (!requirePassword && data.password && data.password.length < 6) {
        errors.push("Le nouveau mot de passe doit contenir au moins 6 caracteres.")
    }

    if (Number.isNaN(data.age)) {
        errors.push("L'age doit etre compris entre 16 et 100 ans.")
    }

    if (!isValidJobGrade(data.jobPosition, data.jobGrade)) {
        errors.push("Selectionnez un poste hierarchique et un grade valides.")
    }

    return { data, errors }
}

const validateComputerPayload = (body) => {
    const data = {
        macAddress: normalizeMacAddress(body.macAddress),
        employeeId: body.employeeId ? Number(body.employeeId) : null
    }
    const errors = []

    if (!isValidMacAddress(data.macAddress)) {
        errors.push("L'adresse MAC doit respecter le format AA:BB:CC:DD:EE:FF.")
    }

    if (data.employeeId !== null && (!Number.isInteger(data.employeeId) || data.employeeId <= 0)) {
        errors.push("L'employe selectionne est invalide.")
    }

    return { data, errors }
}

const findCompanyEmployee = async (companyId, employeeId) =>
    prisma.employee.findFirst({
        where: {
            id: Number(employeeId),
            companyId: Number(companyId)
        },
        include: {
            computer: true
        }
    })

const findCompanyComputer = async (companyId, computerId) =>
    prisma.computer.findFirst({
        where: {
            id: Number(computerId),
            companyId: Number(companyId)
        },
        include: {
            employee: true,
            company: true
        }
    })

const getAvailableEmployeesForComputer = async (companyId, computerId = null) => {
    const employees = await prisma.employee.findMany({
        where: { companyId: Number(companyId) },
        include: { computer: true },
        orderBy: [
            { lastName: "asc" },
            { firstName: "asc" }
        ]
    })

    return employees.filter((employee) => !employee.computer || employee.computer.id === Number(computerId))
}

const ensureEmployeeIsAssignable = async (companyId, employeeId, currentComputerId = null) => {
    if (!employeeId) {
        return null
    }

    const employee = await findCompanyEmployee(companyId, employeeId)
    if (!employee) {
        throw new Error("L'employe selectionne n'existe pas dans cette entreprise.")
    }

    if (employee.computer && employee.computer.id !== Number(currentComputerId)) {
        throw new Error("Cet employe est deja associe a un autre ordinateur.")
    }

    return employee
}

workRouter.post("/employees", companyGuard, upload.single("avatar"), async (req, res) => {
    const { data, errors } = validateEmployeePayload(req.body)

    if (errors.length > 0) {
        setFlash(req, "error", errors.join(" "))
        return res.redirect("/dashboard")
    }

    try {
        const hashedPassword = await hash(data.password, getSaltRounds())

        await prisma.employee.create({
            data: {
                firstName: data.firstName,
                lastName: data.lastName,
                email: data.email,
                password: hashedPassword,
                age: data.age,
                gender: data.gender || null,
                jobPosition: data.jobPosition,
                jobGrade: data.jobGrade,
                avatar: req.file ? req.file.filename : null,
                companyId: Number(req.session.companyId)
            }
        })

        setFlash(req, "success", "Employe cree.")
        res.redirect("/dashboard")
    } catch (error) {
        const message = error.code === "P2002"
            ? "Ce mail est deja utilise par un employe."
            : error.message
        setFlash(req, "error", message)
        res.redirect("/dashboard")
    }
})

workRouter.get("/employees/:id/edit", companyGuard, async (req, res) => {
    const employee = await findCompanyEmployee(req.session.companyId, req.params.id)

    if (!employee) {
        setFlash(req, "error", "Employe introuvable.")
        return res.redirect("/dashboard")
    }

    res.render("pages/editEmployee.twig", {
        title: "Modifier un employe",
        userLogged: req.userLogged,
        authRole: req.authRole,
        employee,
        jobOptions: employeeJobOptions
    })
})

workRouter.post("/employees/:id/edit", companyGuard, upload.single("avatar"), async (req, res) => {
    const employee = await findCompanyEmployee(req.session.companyId, req.params.id)

    if (!employee) {
        setFlash(req, "error", "Employe introuvable.")
        return res.redirect("/dashboard")
    }

    const { data, errors } = validateEmployeePayload(req.body, { requirePassword: false })

    if (errors.length > 0) {
        setFlash(req, "error", errors.join(" "))
        return res.redirect(`/employees/${employee.id}/edit`)
    }

    try {
        const updateData = {
            firstName: data.firstName,
            lastName: data.lastName,
            email: data.email,
            age: data.age,
            gender: data.gender || null,
            jobPosition: data.jobPosition,
            jobGrade: data.jobGrade
        }

        if (data.password) {
            updateData.password = await hash(data.password, getSaltRounds())
        }

        if (req.file) {
            updateData.avatar = req.file.filename
        }

        await prisma.employee.update({
            where: { id: employee.id },
            data: updateData
        })

        setFlash(req, "success", "Employe mis a jour.")
        res.redirect("/dashboard")
    } catch (error) {
        const message = error.code === "P2002"
            ? "Ce mail est deja utilise par un employe."
            : error.message
        setFlash(req, "error", message)
        res.redirect(`/employees/${employee.id}/edit`)
    }
})

workRouter.post("/employees/:id/delete", companyGuard, async (req, res) => {
    const employee = await findCompanyEmployee(req.session.companyId, req.params.id)

    if (!employee) {
        setFlash(req, "error", "Employe introuvable.")
        return res.redirect("/dashboard")
    }

    await prisma.employee.delete({
        where: { id: employee.id }
    })

    setFlash(req, "success", "Employe supprime.")
    res.redirect("/dashboard")
})

workRouter.post("/employees/me/avatar", employeeGuard, upload.single("avatar"), async (req, res) => {
    if (!req.file) {
        setFlash(req, "error", "Selectionnez une image avant d'envoyer le formulaire.")
        return res.redirect("/employee/dashboard")
    }

    await prisma.employee.update({
        where: { id: Number(req.session.employeeId) },
        data: { avatar: req.file.filename }
    })

    setFlash(req, "success", "Avatar mis a jour.")
    res.redirect("/employee/dashboard")
})

workRouter.post("/computers", companyGuard, async (req, res) => {
    const { data, errors } = validateComputerPayload(req.body)

    if (errors.length > 0) {
        setFlash(req, "error", errors.join(" "))
        return res.redirect("/dashboard")
    }

    try {
        await ensureEmployeeIsAssignable(req.session.companyId, data.employeeId)

        await prisma.computer.create({
            data: {
                macAddress: data.macAddress,
                employeeId: data.employeeId,
                companyId: Number(req.session.companyId)
            }
        })

        setFlash(req, "success", "Ordinateur cree.")
        res.redirect("/dashboard")
    } catch (error) {
        const message = error.code === "P2002"
            ? "Cette adresse MAC existe deja ou l'employe est deja assigne."
            : error.message
        setFlash(req, "error", message)
        res.redirect("/dashboard")
    }
})

workRouter.get("/computers/:id/edit", companyGuard, async (req, res) => {
    const computer = await findCompanyComputer(req.session.companyId, req.params.id)

    if (!computer) {
        setFlash(req, "error", "Ordinateur introuvable.")
        return res.redirect("/dashboard")
    }

    const availableEmployees = await getAvailableEmployeesForComputer(req.session.companyId, computer.id)

    res.render("pages/editComputer.twig", {
        title: "Modifier un ordinateur",
        userLogged: req.userLogged,
        authRole: req.authRole,
        computer,
        availableEmployees
    })
})

workRouter.post("/computers/:id/edit", companyGuard, async (req, res) => {
    const computer = await findCompanyComputer(req.session.companyId, req.params.id)

    if (!computer) {
        setFlash(req, "error", "Ordinateur introuvable.")
        return res.redirect("/dashboard")
    }

    const { data, errors } = validateComputerPayload(req.body)

    if (errors.length > 0) {
        setFlash(req, "error", errors.join(" "))
        return res.redirect(`/computers/${computer.id}/edit`)
    }

    try {
        await ensureEmployeeIsAssignable(req.session.companyId, data.employeeId, computer.id)

        await prisma.computer.update({
            where: { id: computer.id },
            data: {
                macAddress: data.macAddress,
                employeeId: data.employeeId
            }
        })

        setFlash(req, "success", "Ordinateur mis a jour.")
        res.redirect("/dashboard")
    } catch (error) {
        const message = error.code === "P2002"
            ? "Cette adresse MAC existe deja ou l'employe est deja assigne."
            : error.message
        setFlash(req, "error", message)
        res.redirect(`/computers/${computer.id}/edit`)
    }
})

workRouter.post("/computers/:id/delete", companyGuard, async (req, res) => {
    const computer = await findCompanyComputer(req.session.companyId, req.params.id)

    if (!computer) {
        setFlash(req, "error", "Ordinateur introuvable.")
        return res.redirect("/dashboard")
    }

    await prisma.computer.delete({
        where: { id: computer.id }
    })

    setFlash(req, "success", "Ordinateur supprime.")
    res.redirect("/dashboard")
})

workRouter.post("/computers/:id/repair", companyGuard, async (req, res) => {
    const computer = await findCompanyComputer(req.session.companyId, req.params.id)

    if (!computer) {
        setFlash(req, "error", "Ordinateur introuvable.")
        return res.redirect("/dashboard")
    }

    await prisma.computer.update({
        where: { id: computer.id },
        data: {
            isBroken: false,
            failureReportedAt: null
        }
    })

    setFlash(req, "success", "Ordinateur marque comme repare.")
    res.redirect("/dashboard")
})

workRouter.post("/employee/computer/report-failure", employeeGuard, async (req, res) => {
    const employee = await prisma.employee.findUnique({
        where: { id: Number(req.session.employeeId) },
        include: { computer: true }
    })

    if (!employee?.computer) {
        setFlash(req, "error", "Aucun ordinateur ne vous est associe.")
        return res.redirect("/employee/dashboard")
    }

    await prisma.computer.update({
        where: { id: employee.computer.id },
        data: {
            isBroken: true,
            failureReportedAt: new Date()
        }
    })

    setFlash(req, "success", "La panne a ete declaree. Votre entreprise la voit maintenant sur son tableau de bord.")
    res.redirect("/employee/dashboard")
})

workRouter.get("/computers/:id/qr", anyAuthGuard, async (req, res) => {
    const computer = await prisma.computer.findUnique({
        where: { id: Number(req.params.id) },
        include: {
            company: true,
            employee: true
        }
    })

    if (!computer) {
        return res.status(404).type("svg").send(fallbackQrCodeSvg("introuvable"))
    }

    const companyOwnsComputer = req.session.companyId && computer.companyId === Number(req.session.companyId)
    const employeeOwnsComputer = req.session.employeeId && computer.employeeId === Number(req.session.employeeId)

    if (!companyOwnsComputer && !employeeOwnsComputer) {
        return res.status(403).type("svg").send(fallbackQrCodeSvg("acces refuse"))
    }

    const apiUrl = buildComputerQrCodeUrl({
        ...computer,
        failureDateLabel: formatDateTime(computer.failureReportedAt)
    })

    try {
        await assertQrCodeApiAvailable(apiUrl)
        res.redirect(apiUrl)
    } catch (error) {
        res.status(200).type("svg").send(fallbackQrCodeSvg(computer.macAddress))
    }
})

export default workRouter

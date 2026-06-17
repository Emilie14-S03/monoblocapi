import { Router } from "express"
import { compare, hash } from "bcrypt"
import { prisma } from "../db.js"
import { companyGuard, employeeGuard } from "../middleware/authGuard.js"
import { employeeJobOptions } from "../utils/jobOptions.js"
import {
    cleanString,
    formatDateTime,
    getSaltRounds,
    isValidEmail,
    isValidSiret,
    normalizeEmail,
    normalizeSiret,
    setFlash
} from "../utils/forms.js"

const userRouter = Router()

const regenerateSession = (req) =>
    new Promise((resolve, reject) => {
        req.session.regenerate((err) => {
            if (err) {
                reject(err)
                return
            }
            resolve()
        })
    })

const destroySession = (req) =>
    new Promise((resolve, reject) => {
        req.session.destroy((err) => {
            if (err) {
                reject(err)
                return
            }
            resolve()
        })
    })

const validateCompanyPayload = (body) => {
    const data = {
        businessName: cleanString(body.businessName),
        siret: normalizeSiret(body.siret),
        directorName: cleanString(body.directorName),
        password: body.password || ""
    }
    const errors = []

    if (data.businessName.length < 2) {
        errors.push("La raison sociale doit contenir au moins 2 caracteres.")
    }

    if (!isValidSiret(data.siret)) {
        errors.push("Le SIRET doit contenir exactement 14 chiffres.")
    }

    if (data.password.length < 6) {
        errors.push("Le mot de passe doit contenir au moins 6 caracteres.")
    }

    return { data, errors }
}

const buildCompanyDashboardData = async (companyId) => {
    const company = await prisma.company.findUnique({
        where: { id: Number(companyId) },
        include: {
            employees: {
                orderBy: [
                    { lastName: "asc" },
                    { firstName: "asc" }
                ],
                include: {
                    computer: true
                }
            },
            computers: {
                orderBy: { macAddress: "asc" },
                include: {
                    employee: true
                }
            }
        }
    })

    if (!company) {
        return null
    }

    const companyWithFormattedComputers = {
        ...company,
        computers: company.computers.map((computer) => ({
            ...computer,
            failureDateLabel: formatDateTime(computer.failureReportedAt)
        }))
    }

    const availableEmployees = company.employees.filter((employee) => !employee.computer)

    return {
        company: companyWithFormattedComputers,
        availableEmployees
    }
}

userRouter.get("/subscribe", (req, res) => {
    res.render("pages/subscribe.twig", {
        title: "Inscription entreprise",
        values: {}
    })
})

userRouter.post("/subscribe", async (req, res) => {
    const { data, errors } = validateCompanyPayload(req.body)

    if (errors.length > 0) {
        return res.status(422).render("pages/subscribe.twig", {
            title: "Inscription entreprise",
            errors,
            values: data
        })
    }

    try {
        const hashedPassword = await hash(data.password, getSaltRounds())

        await prisma.company.create({
            data: {
                businessName: data.businessName,
                siret: data.siret,
                directorName: data.directorName || null,
                password: hashedPassword
            }
        })

        setFlash(req, "success", "Entreprise inscrite. Vous pouvez maintenant vous connecter.")
        res.redirect("/login")
    } catch (error) {
        const message = error.code === "P2002"
            ? "Ce SIRET est deja inscrit."
            : "Impossible de creer l'entreprise pour le moment."

        res.status(422).render("pages/subscribe.twig", {
            title: "Inscription entreprise",
            errors: [message],
            values: data
        })
    }
})

userRouter.get("/login", (req, res) => {
    res.render("pages/login.twig", {
        title: "Connexion",
        values: {}
    })
})

userRouter.post("/login", async (req, res) => {
    const identifier = cleanString(req.body.identifier)
    const password = req.body.password || ""

    try {
        if (!identifier || !password) {
            throw new Error("Renseignez votre identifiant et votre mot de passe.")
        }

        const normalizedSiret = normalizeSiret(identifier)
        let account = null
        let role = null

        if (isValidSiret(normalizedSiret)) {
            account = await prisma.company.findUnique({
                where: { siret: normalizedSiret }
            })
            role = "company"
        } else if (isValidEmail(normalizeEmail(identifier))) {
            account = await prisma.employee.findUnique({
                where: { email: normalizeEmail(identifier) }
            })
            role = "employee"
        }

        if (!account) {
            throw new Error("Identifiants invalides.")
        }

        const passwordMatches = await compare(password, account.password)
        if (!passwordMatches) {
            throw new Error("Identifiants invalides.")
        }

        await regenerateSession(req)

        if (role === "company") {
            req.session.companyId = account.id
            req.session.role = "company"
            return res.redirect("/dashboard")
        }

        req.session.employeeId = account.id
        req.session.role = "employee"
        return res.redirect("/employee/dashboard")
    } catch (error) {
        res.status(401).render("pages/login.twig", {
            title: "Connexion",
            error: error.message,
            values: { identifier }
        })
    }
})

userRouter.get("/dashboard", companyGuard, async (req, res) => {
    const dashboardData = await buildCompanyDashboardData(req.session.companyId)

    if (!dashboardData) {
        setFlash(req, "error", "Votre entreprise est introuvable.")
        return res.redirect("/logout")
    }

    res.render("pages/dashboard.twig", {
        title: "Accueil entreprise",
        userLogged: req.userLogged,
        authRole: req.authRole,
        company: dashboardData.company,
        availableEmployees: dashboardData.availableEmployees,
        jobOptions: employeeJobOptions
    })
})

userRouter.get("/employee/dashboard", employeeGuard, async (req, res) => {
    const employee = await prisma.employee.findUnique({
        where: { id: Number(req.session.employeeId) },
        include: {
            company: true,
            computer: true
        }
    })

    if (!employee) {
        setFlash(req, "error", "Votre compte employe est introuvable.")
        return res.redirect("/logout")
    }

    res.render("pages/employeeDashboard.twig", {
        title: "Mon espace",
        userLogged: employee,
        authRole: req.authRole,
        employee: {
            ...employee,
            failureDateLabel: employee.computer ? formatDateTime(employee.computer.failureReportedAt) : null
        }
    })
})

userRouter.get("/logout", async (req, res, next) => {
    try {
        await destroySession(req)
        res.redirect("/login")
    } catch (error) {
        next(error)
    }
})

export default userRouter

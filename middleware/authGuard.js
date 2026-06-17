import { prisma } from "../db.js"

export const companyGuard = async (req, res, next) => {
    if (req.session.companyId) {
        const company = await prisma.company.findUnique({
            where: {
                id: Number(req.session.companyId)
            }
        })

        if (company) {
            req.userLogged = company
            req.authRole = "company"
            return next()
        }
    }

    res.redirect("/login")
}

export const employeeGuard = async (req, res, next) => {
    if (req.session.employeeId) {
        const employee = await prisma.employee.findUnique({
            where: {
                id: Number(req.session.employeeId)
            },
            include: {
                company: true,
                computer: true
            }
        })

        if (employee) {
            req.userLogged = employee
            req.authRole = "employee"
            return next()
        }
    }

    res.redirect("/login")
}

export const anyAuthGuard = async (req, res, next) => {
    if (req.session.companyId) {
        return companyGuard(req, res, next)
    }

    if (req.session.employeeId) {
        return employeeGuard(req, res, next)
    }

    res.redirect("/login")
}

export const authGuard = companyGuard

export const cleanString = (value = "") => value.toString().trim()

export const normalizeEmail = (value = "") => cleanString(value).toLowerCase()

export const normalizeSiret = (value = "") => cleanString(value).replace(/\s/g, "")

export const normalizeMacAddress = (value = "") =>
    cleanString(value)
        .replace(/-/g, ":")
        .toUpperCase()

export const isValidEmail = (value = "") => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)

export const isValidSiret = (value = "") => /^\d{14}$/.test(value)

export const isValidMacAddress = (value = "") =>
    /^([0-9A-F]{2}:){5}[0-9A-F]{2}$/.test(normalizeMacAddress(value))

export const parseOptionalAge = (value) => {
    if (value === undefined || value === null || cleanString(value) === "") {
        return null
    }

    const age = Number(value)
    if (!Number.isInteger(age) || age < 16 || age > 100) {
        return NaN
    }

    return age
}

export const getSaltRounds = () => Number.parseInt(process.env.SALT || "10", 10)

export const setFlash = (req, type, message) => {
    req.session.flash = { type, message }
}

export const formatDateTime = (date) => {
    if (!date) {
        return null
    }

    return new Intl.DateTimeFormat("fr-FR", {
        dateStyle: "short",
        timeStyle: "short",
        timeZone: "Europe/Paris"
    }).format(date)
}

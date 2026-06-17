const defaultQrCodeApiUrl = "https://api.qrserver.com/v1/create-qr-code/"

export const buildComputerQrCodeUrl = (computer) => {
    const payload = [
        "Big Boss",
        `Entreprise: ${computer.company.businessName}`,
        `SIRET: ${computer.company.siret}`,
        `MAC: ${computer.macAddress}`,
        computer.employee ? `Employe: ${computer.employee.firstName} ${computer.employee.lastName}` : "Employe: non assigne",
        computer.employee?.jobPosition ? `Poste: ${computer.employee.jobPosition} - ${computer.employee.jobGrade}` : "Poste: non renseigne",
        computer.isBroken ? "Etat: en panne" : "Etat: operationnel"
    ].join("\n")

    const baseUrl = process.env.QR_CODE_API_URL || defaultQrCodeApiUrl
    const separator = baseUrl.includes("?") ? "&" : "?"

    return `${baseUrl}${separator}size=180x180&data=${encodeURIComponent(payload)}`
}

export const assertQrCodeApiAvailable = async (url) => {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 2500)

    try {
        const response = await fetch(url, {
            method: "GET",
            signal: controller.signal
        })

        if (!response.ok) {
            throw new Error(`QR Code API unavailable: ${response.status}`)
        }
    } finally {
        clearTimeout(timeout)
    }
}

export const fallbackQrCodeSvg = (macAddress) => `
<svg xmlns="http://www.w3.org/2000/svg" width="180" height="180" viewBox="0 0 180 180" role="img" aria-label="QR code indisponible">
  <rect width="180" height="180" fill="#f4f7f6"/>
  <rect x="16" y="16" width="148" height="148" rx="8" fill="#ffffff" stroke="#b9c8c2"/>
  <path d="M42 42h34v34H42zM104 42h34v34h-34zM42 104h34v34H42z" fill="#23312d"/>
  <path d="M88 90h12v12H88zM106 90h10v10h-10zM122 106h16v16h-16zM88 122h10v16H88zM106 130h12v8h-12z" fill="#5d7c70"/>
  <text x="90" y="86" text-anchor="middle" font-family="Arial, sans-serif" font-size="11" fill="#7a312f">API indisponible</text>
  <text x="90" y="154" text-anchor="middle" font-family="Arial, sans-serif" font-size="10" fill="#23312d">${macAddress}</text>
</svg>
`

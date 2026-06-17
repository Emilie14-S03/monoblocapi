export const employeeJobOptions = [
    {
        label: "Direction",
        grades: [
            "Assistant de direction",
            "Manager",
            "Directeur adjoint",
            "Directeur general"
        ]
    },
    {
        label: "Ressources humaines",
        grades: [
            "Assistant RH",
            "Charge RH",
            "Responsable RH",
            "Directeur RH"
        ]
    },
    {
        label: "Informatique",
        grades: [
            "Technicien support",
            "Administrateur systemes",
            "Ingenieur systemes",
            "Responsable IT"
        ]
    },
    {
        label: "Commercial",
        grades: [
            "Assistant commercial",
            "Commercial",
            "Commercial senior",
            "Responsable commercial"
        ]
    },
    {
        label: "Finance et comptabilite",
        grades: [
            "Assistant comptable",
            "Comptable",
            "Controleur de gestion",
            "Responsable financier"
        ]
    },
    {
        label: "Administration",
        grades: [
            "Assistant administratif",
            "Gestionnaire",
            "Coordinateur administratif",
            "Responsable administratif"
        ]
    },
    {
        label: "Logistique",
        grades: [
            "Agent logistique",
            "Technicien logistique",
            "Coordinateur logistique",
            "Responsable logistique"
        ]
    }
]

export const findJobOption = (jobPosition) =>
    employeeJobOptions.find((job) => job.label === jobPosition)

export const isValidJobGrade = (jobPosition, jobGrade) => {
    const job = findJobOption(jobPosition)
    return Boolean(job && job.grades.includes(jobGrade))
}

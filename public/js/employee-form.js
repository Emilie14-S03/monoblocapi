const syncGradeSelect = (positionSelect) => {
    const gradeSelectId = positionSelect.dataset.gradeSelect
    const gradeSelect = document.getElementById(gradeSelectId)

    if (!gradeSelect) {
        return
    }

    const selectedPosition = positionSelect.value
    let currentSelectionIsAvailable = false

    Array.from(gradeSelect.options).forEach((option) => {
        if (!option.value) {
            option.hidden = false
            option.disabled = false
            return
        }

        const isAvailable = option.dataset.position === selectedPosition
        option.hidden = !isAvailable
        option.disabled = !isAvailable

        if (isAvailable && option.selected) {
            currentSelectionIsAvailable = true
        }
    })

    Array.from(gradeSelect.querySelectorAll("optgroup")).forEach((group) => {
        const hasAvailableOption = Array.from(group.querySelectorAll("option")).some((option) => !option.disabled)
        group.hidden = !hasAvailableOption
    })

    if (!currentSelectionIsAvailable) {
        gradeSelect.value = ""
    }
}

document.querySelectorAll("[data-grade-select]").forEach((positionSelect) => {
    syncGradeSelect(positionSelect)
    positionSelect.addEventListener("change", () => syncGradeSelect(positionSelect))
})

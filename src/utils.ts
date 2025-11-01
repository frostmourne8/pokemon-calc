export function multiplierToPercentage(multiplier: number): string {
    const percent = multiplier* 100
    return `${percent.toFixed(2)}%`;
}
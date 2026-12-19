export class Grader {
  grade(score: number, bonus: boolean, late: boolean): string {
    if (score > 90 && bonus) {
      return 'A+'
    }
    if (score > 90 || (score > 85 && bonus)) {
      return 'A'
    }
    if (score > 80 && !late) {
      return 'B'
    }
    if (score > 70 || bonus) {
      return 'C'
    }
    if (late && score < 50) {
      return 'F'
    }
    return score > 60 ? 'D' : 'E'
  }
}

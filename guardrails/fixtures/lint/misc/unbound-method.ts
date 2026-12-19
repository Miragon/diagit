export class Greeter {
  private readonly name = 'Diagit'

  greet(): string {
    return this.name
  }

  greeting(): () => string {
    return this.greet
  }
}

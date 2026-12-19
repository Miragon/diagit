export class Saver {
  save(): void {
    this.write()
  }

  private async write(): Promise<void> {}
}

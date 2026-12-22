/** Collects everything that needs a person, so one run reports all of it at once. */
export class Problems {
  readonly list: string[] = []

  add(message: string) {
    this.list.push(message)
  }
}

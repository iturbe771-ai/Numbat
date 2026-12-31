/** What makes one game differ from the other outside its look. Everything else in src/engine and src/app is shared. */
export interface Edition {
  /** Name the database uses for this game. */
  readonly id: '120' | 'numbat';
  readonly title: string;
  /** Names for saved data, daily questions and the score counter. The two pages share the web address
   *  iturbe771-ai.github.io, so these must differ. Never change them: players would lose their history. */
  readonly store: string; readonly seed: string; readonly counter: string;
  /** Under the big 120 on the home screen. */
  readonly lead: string;
  /** Shown on the home and results screens, never during play. */
  readonly brand: string;
}

// The preset colors of the subjects. One subject has the same color on Home, in the review, and in the folders of the notes.
// Only the hue is here. The styles give all colors the same lightness and strength, so they look like one family.
export const HUE = { reading: 300, sleep: 265, exercise: 35, weight: 350, diet: 140, journal: 80, day: 230, note: 185, recipe: 60, job: 210, add: 160, organize: 325 };
export function tint(e, id) {
  e.dataset.tint = id;
  e.style.setProperty('--h', HUE[id]);
  return e;
}

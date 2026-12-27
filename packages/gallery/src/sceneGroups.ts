import { activityScenes } from "@schlenkr/quassel";

const GROUPS: Readonly<Record<string, string>> = {
  "Sports": "golf billiards basketball tableTennis bowling curling darts penalty croquet hurdles weightlifting tugOfWar halfpipe kickflip freestyle wheelie trampoline tightrope hulaHoop skippingRope parachute fishing",
  "Games and toys": "seesaw yoyo domino pinball kite dice shellGame whackAMole clawMachine muncher slinky catapult juggle cradle leapfrog rebound peekaboo snowball skippingStone",
  "Animals": "ducks frog sheep fish hamsterWheel snail inchworm crab woodpecker spider butterfly",
  "On the move": "train rocket ufo sailboat submarine helicopter paperPlane coaster cableCar busStop forklift tipper speedBump drawbridge suitcase",
  "Food": "toaster popcorn pancake burger cookie toast chopsticks chopping bubbleGum",
  "Music and film": "vinyl drum pluckedString trombone metronome equalizer clapperboard camera",
  "Tools and household": "hammer handSaw paintRoller tapeMeasure scissors zipper stamp ironing vacuum wateringCan pulley gear magnet magnifier scales abacus clock candle umbrella hammock rug book wastebasket signature morse",
  "Sky and nature": "sunrise moon planet orbit rainCloud bolt windsock lighthouse volcano sprout drop tide",
};

const grouped = Object.entries(GROUPS).map(([title, names]) => ({ title, names: names.split(" ") }));
const known = new Set(grouped.flatMap(({ names }) => names));

export const sceneGroups: readonly { title: string; names: readonly string[] }[] = [
  ...grouped,
  { title: "Dots and signs", names: Object.keys(activityScenes).filter((name) => !known.has(name)) },
];

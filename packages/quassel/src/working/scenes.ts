import { basicScenes } from "./basicScenes";
import type { ActivityScene } from "./kit";
import { motionScenes } from "./motionScenes";
import { objectScenes } from "./objectScenes";
import { pictureStories } from "./pictureStories";
import { playfulScenes } from "./playfulScenes";
import { signStories } from "./signStories";

/** The scenes the activity indicator plays unless the host picks others. */
export const defaultActivityScenes: Record<string, ActivityScene> = { ...signStories, ...pictureStories };

/** All built-in scenes of the activity indicator. */
export const activityScenes: Record<string, ActivityScene> = { ...defaultActivityScenes, ...basicScenes, ...motionScenes, ...playfulScenes, ...objectScenes };

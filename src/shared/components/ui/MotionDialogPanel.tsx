"use client";

import { motion } from "motion/react";
import { DialogPanel } from "./DialogPanel";

/** `DialogPanel` for pop-ups that animate in and out. */
export const MotionDialogPanel = motion.create(DialogPanel);

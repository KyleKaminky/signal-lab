import type { Lab, Lesson } from '../types'
import { iq, modulation } from './instruments'
import { coordinates } from './coordinates'
import { decisions } from './decisions'

export const labs: Lab[] = [iq, modulation]
export const lessons: Lesson[] = [...coordinates, ...decisions]

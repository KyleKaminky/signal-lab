import type { Lab, Lesson } from '../types'
import { interference } from './model'
import { matching } from './matching'
import { tracking } from './tracking'

export const labs: Lab[] = [interference]
export const lessons: Lesson[] = [...matching, ...tracking]

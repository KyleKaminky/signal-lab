import { signal } from './signal'
import { fourier } from './fourier'
import { waves } from './waves'
import { spectrum } from './spectrum'
import type { Lab, Lesson } from '../types'

export const labs: Lab[] = [signal, fourier]
export const lessons: Lesson[] = [...waves, ...spectrum]

import type { View } from '../types'

export const widrow = {
  title: 'Widrow et al. · Adaptive Noise Cancelling, Principles and Applications',
  url: 'https://isl-www.stanford.edu/~widrow/papers/j1975adaptivenoise.pdf',
}
export const wireless = {
  title: 'Tse and Viswanath · Fundamentals of Wireless Communication, ch. 2, The wireless channel',
  url: 'https://web.stanford.edu/~dntse/papers/main.pdf#page=17',
}
export const receiver = {
  title:
    'Korpi et al. · Reference Receiver Based Digital Self-Interference Cancellation in MIMO Full-Duplex Transceivers',
  url: 'https://arxiv.org/abs/1405.2202',
}

// The challenge uses the same rounded measurements the learner can see.
export function read(view: View, label: string) {
  return Number.parseFloat(view.readings.find((r) => r.label === label)?.value ?? '')
}

import { find, startWithPauseButton } from '../examples/shared/pauseButton.js'
import { createVortexStreet } from '../src/index.js'
import { startPlayground } from './playground.js'

startWithPauseButton(find('#pause'), (onStateChange) =>
  createVortexStreet(find('canvas'), {
    radius: ({ height }) => height / 9,
    seeding: 'domain',
    particleCount: ({ width }) => Math.min(1400, width),
    background: '#dce8f2',
    fade: 0.08,
    colors: ['#011C40', '#295773', '#A60D0D'],
    obstacleColor: '#011C40',
    onStateChange,
  }),
)

startPlayground()

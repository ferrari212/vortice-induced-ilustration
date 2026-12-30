import { createVortexStreet } from '../../src/index.js'
import { find, startWithPauseButton } from '../shared/pauseButton.js'

startWithPauseButton(find('#pause'), (onStateChange) =>
  createVortexStreet(find('canvas'), {
    seeding: 'domain',
    particleCount: 5000,
    circulationFactor: 10,
    draw: 'trails',
    fade: 0.01,
    obstacleColor: '#011C40',
    onStateChange,
  }),
)

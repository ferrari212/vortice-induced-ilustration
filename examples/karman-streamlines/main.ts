import { createVortexStreet } from '../../src/index.js'
import { find, startWithPauseButton } from '../shared/pauseButton.js'

// The defaults of the library are the look of this example
startWithPauseButton(find('#pause'), (onStateChange) => createVortexStreet(find('canvas'), { onStateChange }))

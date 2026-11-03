import type { Design } from '../../interface/design'
import PageRoot from './PageRoot.vue'
import CoverPage from '../standard/CoverPage.vue'
import EndPage from '../standard/EndPage.vue'
import tokens from './tokens'

const design: Design = { Root: PageRoot, CoverPage, EndPage, tokens }
export default design

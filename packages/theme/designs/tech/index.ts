import defaultDesign from '../default'
import PageRoot from './PageRoot.vue'
import Header from './Header.vue'
import Footer from './Footer.vue'
import tokens from './tokens'

const design = { ...defaultDesign, Root: PageRoot, Header, Footer, tokens }
export default design

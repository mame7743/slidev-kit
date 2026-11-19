import defaultDesign from '../default'
import PageRoot from './PageRoot.vue'
import Header from './Header.vue'
import Footer from './Footer.vue'
import CoverPage from './CoverPage.vue'
import SectionPage from './SectionPage.vue'
import EndPage from './EndPage.vue'
import tokens from './tokens'

const design = { ...defaultDesign, Root: PageRoot, Header, Footer, tokens, layouts: { cover: CoverPage, section: SectionPage, end: EndPage } }
export default design

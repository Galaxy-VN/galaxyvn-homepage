import type { PropsWithChildren } from 'react'
import { motion } from 'framer-motion'
import { Box } from '@chakra-ui/react'

type SectionProps = PropsWithChildren<{
    delay?: number
}>

const Section = ({ children, delay = 0 }: SectionProps) => (
    <Box mb={6}>
        <motion.div
            initial={{ y: 10, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 0.8, delay }}
        >
            {children}
        </motion.div>
    </Box>
)

export default Section

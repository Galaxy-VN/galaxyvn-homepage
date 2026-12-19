import { forwardRef, type PropsWithChildren } from 'react'
import { Box, Spinner } from '@chakra-ui/react'

export const BlockSpinner = () => (
    <Spinner
        size="xl"
        position="absolute"
        left="50%"
        top="50%"
        ml="calc(0px - var(--spinner-size) / 2)"
        mt="calc(0px - var(--spinner-size))"
    />
)

export const BlockContainer = forwardRef<HTMLDivElement, PropsWithChildren>(
    ({ children }, ref) => (
        <Box
            ref={ref}
            className="voxel-moon"
            m="auto"
            // Margins are tuned to the galaxy model's projected bounds so the
            // canvas never overlaps the navbar above or the intro below.
            mt={['-20px', '-56px', '-90px']}
            mb={['0px', '-24px', '-50px']}
            w={[290, 490, 650]}
            h={[290, 490, 650]}
            position="relative"
        >
            {children}
        </Box>
    )
)
BlockContainer.displayName = 'BlockContainer'

const Loader = () => {
    return (
        <BlockContainer>
            <BlockSpinner />
        </BlockContainer>
    )
}

export default Loader

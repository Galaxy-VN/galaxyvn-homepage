import { Box } from '@chakra-ui/react'

export const Footer = () => {
    return (
        <Box textAlign="center" opacity={0.4} fontSize="sm">
            &copy; {new Date().getFullYear()} GalaxyVN. All Rights Reserved.
        </Box>
    )
}

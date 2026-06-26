import { withAuth } from "next-auth/middleware"
import { NextResponse } from "next/server"

export default withAuth(
    function middleware(req) {
        const token = req.nextauth.token
        const path = req.nextUrl.pathname

        // Rute yang membutuhkan otorisasi role
        const isMasterRoute = path.startsWith('/master')
        const isPendaftaranRoute = path.startsWith('/pendaftaran')
        const isPemeriksaanRoute = path.startsWith('/pemeriksaan')
        const isFarmasiRoute = path.startsWith('/farmasi')
        const isKasirRoute = path.startsWith('/kasir')

        // ADMIN boleh mengakses apa saja
        if (token?.role === "ADMIN") {
            return NextResponse.next()
        }

        if (isMasterRoute) {
            // Hanya ADMIN yang boleh akses /master
            return NextResponse.redirect(new URL('/', req.url))
        }

        if (isPendaftaranRoute && token?.role !== "PENDAFTARAN") {
            return NextResponse.redirect(new URL('/', req.url))
        }

        if (isPemeriksaanRoute && token?.role !== "DOKTER") {
            return NextResponse.redirect(new URL('/', req.url))
        }

        if (isFarmasiRoute && token?.role !== "FARMASI") {
            return NextResponse.redirect(new URL('/', req.url))
        }

        if (isKasirRoute && token?.role !== "KASIR") {
            return NextResponse.redirect(new URL('/', req.url))
        }

        return NextResponse.next()
    },
    {
        callbacks: {
            authorized: ({ token }) => !!token, // Harus login
        },
        pages: {
            signIn: '/login', // Redirect kesini jika belum login
        }
    }
)

export const config = {
    matcher: [
        "/",
        "/master/:path*",
        "/pendaftaran/:path*",
        "/pemeriksaan/:path*",
        "/farmasi/:path*",
        "/kasir/:path*"
    ]
}

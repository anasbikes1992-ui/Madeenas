import { PrismaClient } from '@prisma/client'
import * as bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

async function createAdmin() {
  try {
    const email = process.env.ADMIN_EMAIL?.trim()
    const password = process.env.ADMIN_PASSWORD

    if (!email || !password || password.length < 12) {
      throw new Error(
        'Missing required env vars: set ADMIN_EMAIL and ADMIN_PASSWORD (min 12 chars) before running create-admin.'
      )
    }

    const hashedPassword = await bcrypt.hash(password, 12)

    const existingUser = await prisma.user.findUnique({
      where: { email },
    })

    if (existingUser) {
      await prisma.user.update({
        where: { email },
        data: {
          password: hashedPassword,
          role: 'ADMIN',
        },
      })
      console.log(`Admin user updated for ${email} (role: ADMIN)`)
    } else {
      await prisma.user.create({
        data: {
          email,
          name: 'Admin User',
          password: hashedPassword,
          role: 'ADMIN',
        },
      })
      console.log(`Admin user created for ${email} (role: ADMIN)`)
    }

    const baseUrl = process.env.NEXTAUTH_URL || 'http://localhost:3000'
    console.log(`Sign in at: ${baseUrl}/login`)
  } catch (error) {
    console.error('Error:', error)
    process.exitCode = 1
  } finally {
    await prisma.$disconnect()
  }
}

void createAdmin()

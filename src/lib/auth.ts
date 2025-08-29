import { getServerSession } from "next-auth/next"
import { redirect } from "next/navigation"
import bcrypt from "bcryptjs"
import { authOptions } from "@/lib/auth-config"

// Get the NextAuth configuration
export async function getAuthSession() {
  return await getServerSession(authOptions)
}

// Require authentication - redirect to login if not authenticated
export async function requireAuth() {
  const session = await getAuthSession()
  
  if (!session?.user) {
    redirect("/login")
  }
  
  return session
}

// Hash password utility
export async function hashPassword(password: string): Promise<string> {
  const saltRounds = 12
  return await bcrypt.hash(password, saltRounds)
}

// Verify password utility
export async function verifyPassword(password: string, hashedPassword: string): Promise<boolean> {
  return await bcrypt.compare(password, hashedPassword)
}
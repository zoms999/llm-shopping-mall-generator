import { Prisma } from '@prisma/client'

// Export Prisma generated types
export type User = Prisma.UserGetPayload<{}>
export type Site = Prisma.SiteGetPayload<{}>
export type Page = Prisma.PageGetPayload<{}>
export type Section = Prisma.SectionGetPayload<{}>
export type Product = Prisma.ProductGetPayload<{}>
export type GenerationJob = Prisma.GenerationJobGetPayload<{}>
export type SiteSettings = Prisma.SiteSettingsGetPayload<{}>
export type SiteAdmin = Prisma.SiteAdminGetPayload<{}>
export type Address = Prisma.AddressGetPayload<{}>
export type AdminInvitation = Prisma.AdminInvitationGetPayload<{}>
export type Order = Prisma.OrderGetPayload<{}>
export type OrderItem = Prisma.OrderItemGetPayload<{}>
export type Payment = Prisma.PaymentGetPayload<{}>

// Export enums
export { 
  SiteStatus, 
  SectionType, 
  JobStatus, 
  AdminRole, 
  AddressType, 
  OrderStatus, 
  PaymentStatus, 
  PgProvider 
} from '@prisma/client'

// Complex types with relations
export type SiteWithRelations = Prisma.SiteGetPayload<{
  include: {
    owner: true
    pages: {
      include: {
        sections: true
      }
    }
    products: true
    jobs: true
    settings: true
    admins: {
      include: {
        user: true
      }
    }
    addresses: true
    orders: {
      include: {
        items: true
        payment: true
      }
    }
  }
}>

export type SiteWithSettings = Prisma.SiteGetPayload<{
  include: {
    settings: true
  }
}>

export type SiteWithAdmins = Prisma.SiteGetPayload<{
  include: {
    admins: {
      include: {
        user: true
        inviter: true
      }
    }
  }
}>

export type PageWithSections = Prisma.PageGetPayload<{
  include: {
    sections: true
  }
}>

export type UserWithSites = Prisma.UserGetPayload<{
  include: {
    sites: true
  }
}>

export type UserWithAdminSites = Prisma.UserGetPayload<{
  include: {
    sites: true
    adminSites: {
      include: {
        site: true
      }
    }
  }
}>

export type SiteWithCounts = Prisma.SiteGetPayload<{
  include: {
    _count: {
      select: {
        products: true
        pages: true
        orders: true
        admins: true
      }
    }
    settings: true
  }
}>

export type OrderWithDetails = Prisma.OrderGetPayload<{
  include: {
    items: {
      include: {
        product: true
      }
    }
    payment: true
    site: true
  }
}>

export type ProductWithOrderItems = Prisma.ProductGetPayload<{
  include: {
    orderItems: true
    site: true
  }
}>

export type AdminInvitationWithDetails = Prisma.AdminInvitationGetPayload<{
  include: {
    site: true
    inviter: true
  }
}>

// Theme type for Site.theme JSON field
export interface SiteTheme {
  colors: string[]
  tone: string
  mood: string[]
}

// Section data types for different section types
export interface HeroSectionData {
  headline: string
  subtext: string
  ctaText: string
  ctaLink?: string
  backgroundImage?: string
}

export interface ProductGridSectionData {
  title: string
  subtitle?: string
  productIds: string[]
  columns: number
}

export interface CategoryGridSectionData {
  title: string
  categories: Array<{
    name: string
    image?: string
    productCount: number
  }>
}

export interface BannerSectionData {
  title: string
  subtitle?: string
  image?: string
  ctaText?: string
  ctaLink?: string
  backgroundColor?: string
}

export interface FooterSectionData {
  companyName: string
  description?: string
  links: Array<{
    title: string
    url: string
  }>
  socialLinks?: Array<{
    platform: string
    url: string
  }>
}

// Union type for all section data types
export type SectionData = 
  | HeroSectionData 
  | ProductGridSectionData 
  | CategoryGridSectionData 
  | BannerSectionData 
  | FooterSectionData

// Business info type for SiteSettings.businessInfo JSON field
export interface BusinessInfo {
  businessNumber?: string
  companyName?: string
  address?: string
  ecommerceNumber?: string
  phone?: string
  email?: string
}

// Admin permissions type for SiteAdmin.permissions JSON field
export interface AdminPermissions {
  canManageProducts: boolean
  canManageOrders: boolean
  canManageSettings: boolean
  canManageAdmins: boolean
  canViewAnalytics: boolean
}

// Shipping address type for Order.shippingAddress JSON field
export interface ShippingAddress {
  name: string
  phone: string
  address: string
  detailAddress: string
  postalCode: string
  memo?: string
}

// Product snapshot type for OrderItem.productSnapshot JSON field
export interface ProductSnapshot {
  title: string
  price: number
  imageUrl?: string
  category?: string
  description?: string
}
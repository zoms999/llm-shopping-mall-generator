import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-config';
import { redirect } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { ProductManagement } from '@/components/products/ProductManagement';

interface ProductsPageProps {
  params: Promise<{
    siteId: string;
  }>;
}

export default async function ProductsPage({ params }: ProductsPageProps) {
  const { siteId } = await params;
  const session = await getServerSession(authOptions);
  
  if (!session?.user?.email) {
    redirect('/login');
  }

  // Get user from database
  const user = await prisma.user.findUnique({
    where: { email: session.user.email }
  });

  if (!user) {
    redirect('/login');
  }

  // 사이트 소유권 확인
  const site = await prisma.site.findFirst({
    where: {
      id: siteId,
      OR: [
        { ownerId: user.id },
        {
          admins: {
            some: {
              userId: user.id,
            },
          },
        },
      ],
    },
    select: {
      id: true,
      name: true,
      ownerId: true,
    },
  });

  if (!site) {
    redirect('/dashboard');
  }

  return (
    <div className="container mx-auto py-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">상품 관리</h1>
        <p className="text-gray-600 mt-1">{site.name}의 상품을 관리합니다</p>
      </div>
      
      <ProductManagement siteId={siteId} />
    </div>
  );
}
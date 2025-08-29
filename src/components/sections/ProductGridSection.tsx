import { ProductGridSectionData, Product } from '@/types/database'

interface ProductGridSectionProps {
  data: ProductGridSectionData
  products: Product[]
}

export default function ProductGridSection({ data, products }: ProductGridSectionProps) {
  const { title, subtitle, columns } = data
  
  // Filter products based on productIds from data, or show all if no productIds specified
  const displayProducts = data.productIds && data.productIds.length > 0
    ? products.filter(product => data.productIds.includes(product.id))
    : products.slice(0, columns * 2) // Show first few products if no specific IDs

  const gridCols = {
    2: 'grid-cols-1 md:grid-cols-2',
    3: 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3',
    4: 'grid-cols-1 md:grid-cols-2 lg:grid-cols-4',
  }[columns] || 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3'

  return (
    <section className="py-16 px-4 bg-gray-50">
      <div className="max-w-6xl mx-auto">
        <div className="text-center mb-12">
          <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">
            {title}
          </h2>
          {subtitle && (
            <p className="text-lg text-gray-600 max-w-2xl mx-auto">
              {subtitle}
            </p>
          )}
        </div>
        
        <div className={`grid ${gridCols} gap-6`}>
          {displayProducts.map((product) => (
            <div 
              key={product.id}
              className="bg-white rounded-lg shadow-md overflow-hidden hover:shadow-lg transition-shadow"
            >
              <div className="aspect-square bg-gray-200 flex items-center justify-center">
                {product.imageUrl ? (
                  <img 
                    src={product.imageUrl} 
                    alt={product.title}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="text-gray-400 text-center">
                    <div className="w-16 h-16 mx-auto mb-2 bg-gray-300 rounded"></div>
                    <span className="text-sm">No Image</span>
                  </div>
                )}
              </div>
              
              <div className="p-4">
                <h3 className="font-semibold text-lg text-gray-900 mb-2">
                  {product.title}
                </h3>
                
                <div className="flex items-center justify-between">
                  <span className="text-2xl font-bold text-blue-600">
                    ${product.price.toFixed(2)}
                  </span>
                  
                  {product.category && (
                    <span className="text-sm text-gray-500 bg-gray-100 px-2 py-1 rounded">
                      {product.category}
                    </span>
                  )}
                </div>
                
                {product.tags.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {product.tags.slice(0, 3).map((tag, index) => (
                      <span 
                        key={index}
                        className="text-xs text-blue-600 bg-blue-50 px-2 py-1 rounded"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
        
        {displayProducts.length === 0 && (
          <div className="text-center py-12">
            <p className="text-gray-500">No products to display</p>
          </div>
        )}
      </div>
    </section>
  )
}
import { CategoryGridSectionData } from '@/types/database'

interface CategoryGridSectionProps {
  data: CategoryGridSectionData
}

export default function CategoryGridSection({ data }: CategoryGridSectionProps) {
  const { title, categories } = data

  return (
    <section className="py-16 px-4 bg-white">
      <div className="max-w-6xl mx-auto">
        <div className="text-center mb-12">
          <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">
            {title}
          </h2>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {categories.map((category, index) => (
            <div 
              key={index}
              className="bg-gray-50 rounded-lg overflow-hidden hover:shadow-lg transition-shadow cursor-pointer"
            >
              <div className="aspect-video bg-gray-200 flex items-center justify-center">
                {category.image ? (
                  <img 
                    src={category.image} 
                    alt={category.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="text-gray-400 text-center">
                    <div className="w-16 h-16 mx-auto mb-2 bg-gray-300 rounded"></div>
                    <span className="text-sm">Category Image</span>
                  </div>
                )}
              </div>
              
              <div className="p-6">
                <h3 className="font-semibold text-xl text-gray-900 mb-2">
                  {category.name}
                </h3>
                
                <p className="text-gray-600">
                  {category.productCount} {category.productCount === 1 ? 'product' : 'products'}
                </p>
              </div>
            </div>
          ))}
        </div>
        
        {categories.length === 0 && (
          <div className="text-center py-12">
            <p className="text-gray-500">No categories to display</p>
          </div>
        )}
      </div>
    </section>
  )
}
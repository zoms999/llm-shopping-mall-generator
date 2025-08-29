import { FooterSectionData } from '@/types/database'

interface FooterSectionProps {
  data: FooterSectionData
}

export default function FooterSection({ data }: FooterSectionProps) {
  const { companyName, description, links, socialLinks } = data

  return (
    <footer className="bg-gray-900 text-white py-12 px-4">
      <div className="max-w-6xl mx-auto">
        <div className="grid md:grid-cols-3 gap-8">
          {/* Company Info */}
          <div className="md:col-span-1">
            <h3 className="text-2xl font-bold mb-4">{companyName}</h3>
            {description && (
              <p className="text-gray-300 mb-4">{description}</p>
            )}
            
            {/* Social Links */}
            {socialLinks && socialLinks.length > 0 && (
              <div className="flex space-x-4">
                {socialLinks.map((social, index) => (
                  <a
                    key={index}
                    href={social.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-gray-300 hover:text-white transition-colors"
                  >
                    <span className="capitalize">{social.platform}</span>
                  </a>
                ))}
              </div>
            )}
          </div>
          
          {/* Links */}
          <div className="md:col-span-2">
            {links && links.length > 0 && (
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <h4 className="text-lg font-semibold mb-4">Quick Links</h4>
                  <ul className="space-y-2">
                    {links.slice(0, Math.ceil(links.length / 2)).map((link, index) => (
                      <li key={index}>
                        <a
                          href={link.url}
                          className="text-gray-300 hover:text-white transition-colors"
                        >
                          {link.title}
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
                
                {links.length > 1 && (
                  <div>
                    <h4 className="text-lg font-semibold mb-4">More</h4>
                    <ul className="space-y-2">
                      {links.slice(Math.ceil(links.length / 2)).map((link, index) => (
                        <li key={index}>
                          <a
                            href={link.url}
                            className="text-gray-300 hover:text-white transition-colors"
                          >
                            {link.title}
                          </a>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
        
        {/* Copyright */}
        <div className="border-t border-gray-700 mt-8 pt-8 text-center">
          <p className="text-gray-400">
            © {new Date().getFullYear()} {companyName}. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  )
}
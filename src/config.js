export const CONFIG = {
  repoOwner: 'mostafa-khalid208',
  repoName: 'My-CV-Communications-Electronics-Engineer',
  repoBranch: 'main',
  knownSubpaths: [
    '/My-CV-Communications-Electronics-Engineer',
    '/Test'
  ],
  siteName: 'Eng. Mostafa Khalid Sallam | MKS.Tech',
  siteUrl: 'https://mostafa-khalid208.github.io/My-CV-Communications-Electronics-Engineer',
  fallbackArticleImage: 'https://i.postimg.cc/bJjPN3Y3/IMG_20251124_054956_985.png',
  fallbackTeachingImage: 'https://i.postimg.cc/8z5PqKsM/Picsart_26_01_14_23_40_58_850.png',
  pageSize: 12,
  routeMeta: [
    { id: 'home', path: '/', icon: 'fas fa-home', labelKey: 'nav_home', inTopBar: true, inDock: true },
    { id: 'about', path: '/about', icon: 'fas fa-user', labelKey: 'nav_about', inTopBar: true },
    { id: 'specializations', path: '/specializations', icon: 'fas fa-star', labelKey: 'nav_specializations', inMore: true },
    { id: 'experience', path: '/experience', icon: 'fas fa-briefcase', labelKey: 'nav_experience', inTopBar: true },
    { id: 'education', path: '/education', icon: 'fas fa-graduation-cap', labelKey: 'nav_education', inMore: true },
    { id: 'projects', path: '/projects', icon: 'fas fa-project-diagram', labelKey: 'nav_projects', inTopBar: true, inDock: true },
    { id: 'skills', path: '/skills', icon: 'fas fa-code', labelKey: 'nav_skills', inMore: true },
    { id: 'training', path: '/training', icon: 'fas fa-certificate', labelKey: 'nav_training', inMore: true },
    { id: 'courses', path: '/courses', icon: 'fas fa-book-open', labelKey: 'nav_courses', inMore: true },
    { id: 'certificates', path: '/certificates', icon: 'fas fa-award', labelKey: 'nav_certificates', inMore: true },
    { id: 'articles', path: '/articles', icon: 'fas fa-newspaper', labelKey: 'nav_articles', inTopBar: true, inDock: true },
    { id: 'teachings', path: '/teachings', icon: 'fas fa-chalkboard-teacher', labelKey: 'nav_teachings', inTopBar: true, inDock: true },
    { id: 'contact', path: '/contact', icon: 'fas fa-envelope', labelKey: 'nav_contact', inTopBar: true }
  ],
  articleCategories: [
    { id: 'all', en: 'All', ar: 'الكل' },
    { id: 'telecommunications', en: 'Telecom', ar: 'الاتصالات' },
    { id: '4G', en: '4G', ar: '4G' },
    { id: '5G', en: '5G', ar: '5G' },
    { id: '6G', en: '6G', ar: '6G' },
    { id: 'microwaves', en: 'Microwaves', ar: 'الميكروويف' },
    { id: 'transmission', en: 'Transmission', ar: 'الإرسال والنقل' },
    { id: 'networks', en: 'Networks', ar: 'الشبكات' },
    { id: 'optical', en: 'Optical Comm', ar: 'الاتصالات الضوئية' },
    { id: 'satellite', en: 'Satellite', ar: 'الأقمار الصناعية' },
    { id: 'ai', en: 'AI & ML', ar: 'الذكاء الاصطناعي' },
    { id: 'data_science', en: 'Data Science', ar: 'علم البيانات' },
    { id: 'programming', en: 'Programming', ar: 'البرمجة' },
    { id: 'technology', en: 'Technology', ar: 'التكنولوجيا' },
    { id: 'cyber_security', en: 'Cyber Security', ar: 'الأمن السيبراني' },
    { id: 'science', en: 'Science', ar: 'العلوم' },
    { id: 'astronomy_space', en: 'Astronomy / Space', ar: 'الفلك والفضاء' },
    { id: 'tips_warnings', en: 'Tips & Warnings', ar: 'نصائح وتحذيرات' },
    { id: 'political_economic', en: 'Politics & Economy', ar: 'السياسة والاقتصاد' },
    { id: 'historical', en: 'Historical', ar: 'التاريخ' },
    { id: 'religious', en: 'Religious', ar: 'دينية' },
    { id: 'other', en: 'Other', ar: 'أخرى' }
  ]
};

export function normalizeCategory(cat) {
  if (!cat) return 'other';
  const map = {
    cybersecurity: 'cyber_security',
    politics_economy: 'political_economic'
  };
  return map[cat] || cat;
}

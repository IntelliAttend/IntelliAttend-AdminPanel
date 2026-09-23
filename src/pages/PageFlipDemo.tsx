import ThreeDImagePageflip, { type PageFlipLeaf } from '@/components/lightswind/3d-image-pageflip'

const pages: PageFlipLeaf[] = [
  {
    frontImage: 'https://images.unsplash.com/photo-1522202176988-66273c2fd55f?w=460&q=80',
    frontTitle: 'Modern Web Development',
    frontSubtitle: 'Hands-on course notes',
    frontBadge: 'CSE',
    backImage: 'https://images.unsplash.com/photo-1531482615713-2afd69097998?w=460&q=80',
    backTitle: 'Chapter 1 — Foundations',
    backSubtitle: 'HTML, CSS & JavaScript fundamentals',
    backBadge: 'Unit 1',
  },
  {
    frontImage: 'https://images.unsplash.com/photo-1507413245164-6160d8298b31?w=460&q=80',
    frontTitle: 'Data Structures & Algorithms',
    frontSubtitle: 'Problem-solving with complexity analysis',
    frontBadge: 'AI & ML',
    backImage: 'https://images.unsplash.com/photo-1515879218367-8466d910aaa4?w=460&q=80',
    backTitle: 'Chapter 2 — Arrays & Hashing',
    backSubtitle: 'Two pointers, sliding window, hash maps',
    backBadge: 'Unit 2',
  },
  {
    frontImage: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=460&q=80',
    frontTitle: 'Machine Learning Essentials',
    frontSubtitle: 'Supervised learning and model evaluation',
    frontBadge: 'AI & ML',
    backImage: 'https://images.unsplash.com/photo-1555949963-aa79dcee981c?w=460&q=80',
    backTitle: 'Chapter 3 — Regression',
    backSubtitle: 'Linear, logistic, and regularization',
    backBadge: 'Unit 3',
  },
  {
    frontImage: 'https://images.unsplash.com/photo-1550751827-4bd374c3f58b?w=460&q=80',
    frontTitle: 'Cybersecurity Fundamentals',
    frontSubtitle: 'Threats, cryptography, secure design',
    frontBadge: 'CSE',
    backImage: 'https://images.unsplash.com/photo-1563986768609-322da13575f3?w=460&q=80',
    backTitle: 'Chapter 4 — Network Security',
    backSubtitle: 'Firewalls, TLS, and zero-trust models',
    backBadge: 'Unit 4',
  },
  {
    frontImage: 'https://images.unsplash.com/photo-1504384308090-c894fdcc538d?w=460&q=80',
    frontTitle: 'Computer Networks',
    frontSubtitle: 'OSI model to application protocols',
    frontBadge: 'ECE',
    backImage: 'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?w=460&q=80',
    backTitle: 'Chapter 5 — Transport Layer',
    backSubtitle: 'TCP, UDP, and congestion control',
    backBadge: 'Unit 5',
  },
]

export default function PageFlipDemo() {
  return (
    <div className="flex min-h-screen w-full flex-col items-center justify-center bg-zinc-950 p-6">
      <div className="mb-8 text-center">
        <h1 className="text-2xl font-bold text-white">3D Image Pageflip</h1>
        <p className="mt-1 text-sm text-zinc-400">Hover a leaf to flip the page</p>
      </div>
      <ThreeDImagePageflip
        pages={pages}
        pageWidth={230}
        pageHeight={330}
        perspective={1300}
        duration={0.65}
        peekAngle={14}
        spineShift={true}
        showPageNumbers={true}
      />
    </div>
  )
}
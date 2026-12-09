const sampleVideo = "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4";
const lessons = (courseTitle, projectTitle) => [{
  title: "Start here: " + courseTitle,
  summary: "A short welcome and a clear map of what you will build.",
  videoUrl: sampleVideo,
  durationSeconds: 83,
  isPreview: true
}, {
  title: projectTitle,
  summary: "Turn the core idea into a practical project you can show.",
  videoUrl: sampleVideo,
  durationSeconds: 128,
  isPreview: false
}];

export const sampleCourses = [
  {
    title: "Product Design Foundations", slug: "product-design-foundations",
    subtitle: "Turn good questions into clear, useful digital experiences.",
    description: "Learn a practical product design process from discovery to delivery. Map a user journey, sketch options, create a simple prototype, and explain your choices with confidence.",
    category: "Design", level: "Beginner", language: "English",
    thumbnailUrl: "https://images.unsplash.com/photo-1559028012-481c04fa702d?auto=format&fit=crop&w=1200&q=85",
    priceInPaise: 0,
    learningOutcomes: ["Run a focused user interview", "Map a clear end-to-end journey", "Prototype and test a core flow"],
    modules: [{ title: "Get the foundations", lessons: lessons("Product Design Foundations", "Build your first real example") }],
    status: "published"
  },
  {
    title: "React Interfaces That Feel Great", slug: "react-interfaces-that-feel-great",
    subtitle: "Build polished, accessible interfaces with reusable React patterns.",
    description: "A hands-on path through component design, state, forms, accessibility, and responsive layouts. Finish with a small product dashboard and reusable interface patterns.",
    category: "Development", level: "Intermediate", language: "English",
    thumbnailUrl: "https://images.unsplash.com/photo-1633356122544-f134324a6cee?auto=format&fit=crop&w=1200&q=85",
    priceInPaise: 149900,
    learningOutcomes: ["Structure reusable React components", "Manage forms and async state", "Ship accessible responsive layouts"],
    modules: [{ title: "The component toolkit", lessons: lessons("React Interfaces That Feel Great", "Build an accessible dashboard") }],
    status: "published"
  },
  {
    title: "Data Stories for Everyday Work", slug: "data-stories-for-everyday-work",
    subtitle: "Make numbers easier to understand, discuss, and act on.",
    description: "Choose the right chart, clean up the story, and make a concise recommendation. Use familiar work scenarios to practice turning raw observations into useful decisions.",
    category: "Business", level: "Beginner", language: "English",
    thumbnailUrl: "https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=1200&q=85",
    priceInPaise: 89900,
    learningOutcomes: ["Select a chart for the question", "Write a clear takeaway", "Present a recommendation with context"],
    modules: [{ title: "From data to decision", lessons: lessons("Data Stories for Everyday Work", "Present a useful recommendation") }],
    status: "published"
  },
  {
    title: "A Calm Start to Personal Finance", slug: "calm-start-personal-finance",
    subtitle: "Build simple money habits around the life you have today.",
    description: "Understand cash flow, set a flexible budget, and create a realistic savings plan. This beginner-friendly course focuses on practical habits and everyday choices.",
    category: "Personal growth", level: "Beginner", language: "English",
    thumbnailUrl: "https://images.unsplash.com/photo-1554224155-6726b3ff858f?auto=format&fit=crop&w=1200&q=85",
    priceInPaise: 0,
    learningOutcomes: ["Make a simple monthly money map", "Choose a budget approach that fits", "Set a savings goal you can sustain"],
    modules: [{ title: "Build your money map", lessons: lessons("A Calm Start to Personal Finance", "Set one lasting savings goal") }],
    status: "published"
  }
];


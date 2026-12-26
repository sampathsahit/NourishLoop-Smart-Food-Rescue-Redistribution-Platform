export const TOTAL_FRAMES = 64;
export const FRAME_WIDTH = 480;
export const FRAME_HEIGHT = 270;

export function getFrameUrl(index: number): string {
  const clamped = Math.max(1, Math.min(TOTAL_FRAMES, index));
  return `/frames-hero/${String(clamped).padStart(3, '0')}.webp`;
}

export interface HeroChapter {
  id: string;
  label: string;
  frameRange: [number, number];
  eyebrow: string;
  title: string;
  description: string;
  metric: string;
  metricLabel: string;
}

export const HERO_CHAPTERS: HeroChapter[] = [
  {
    id: 'rescue',
    label: '01 · Rescue',
    frameRange: [0, 0.34],
    eyebrow: 'From Kitchens to Purpose',
    title: 'Fresh Surplus, Ready to Share',
    description:
      'Partner restaurants and hotels log surplus meals and produce within minutes—preserved fresh before closing hours.',
    metric: '01–24',
    metricLabel: 'Frames · Origin Scene',
  },
  {
    id: 'dispatch',
    label: '02 · Orbit',
    frameRange: [0.34, 0.68],
    eyebrow: 'Coordinated Logistics',
    title: 'Golden-Route Dispatch Across the City',
    description:
      'Verified NGOs claim donations in real time while insulated rescue vans trace the shortest route from donor to shelter.',
    metric: '25–48',
    metricLabel: 'Frames · Active Transit',
  },
  {
    id: 'impact',
    label: '03 · Nourish',
    frameRange: [0.68, 1],
    eyebrow: 'Closing the Loop',
    title: 'Every Saved Meal Reaches a Community',
    description:
      'As the globe rotates into warm harvest light, surplus transforms into dignified nutrition and measurable climate action.',
    metric: '49–72',
    metricLabel: 'Frames · Community Arrival',
  },
];

export interface JourneyStep {
  number: string;
  title: string;
  subtitle: string;
  description: string;
  detail: string;
  icon: 'utensils' | 'package' | 'heart' | 'truck' | 'users';
}

export const JOURNEY_STEPS: JourneyStep[] = [
  {
    number: '01',
    title: 'Restaurant / Hotel',
    subtitle: 'Surplus Identified',
    description:
      'Hospitality kitchens, bakeries, and caterers finish service with untouched, freshly prepared meals and produce.',
    detail: 'Quality-checked & sealed for safe transport',
    icon: 'utensils',
  },
  {
    number: '02',
    title: 'Food Donation',
    subtitle: 'Listed in Seconds',
    description:
      'Donors log quantity, allergen details, and pickup windows on NourishLoop so nearby partners can respond immediately.',
    detail: 'Temperature & shelf-life tagged automatically',
    icon: 'package',
  },
  {
    number: '03',
    title: 'NGO / Trust',
    subtitle: 'Verified Claim',
    description:
      'Registered shelters, soup kitchens, and community trusts claim matching portions with transparent scheduling.',
    detail: 'Direct match based on household need',
    icon: 'heart',
  },
  {
    number: '04',
    title: 'Delivery',
    subtitle: 'Swift Pickup',
    description:
      'Volunteer riders and refrigerated rescue vans collect donations and optimize routes to preserve freshness.',
    detail: 'Average rescue window under 45 minutes',
    icon: 'truck',
  },
  {
    number: '05',
    title: 'Community',
    subtitle: 'Second Life Shared',
    description:
      'Nutritious meals reach families, elders, and students—turning potential landfill waste into dignity and hope.',
    detail: 'Every handoff closes the nourishment loop',
    icon: 'users',
  },
];

export interface HowItWorksItem {
  step: string;
  title: string;
  description: string;
  highlight: string;
  icon: 'plus' | 'search' | 'calendar' | 'route';
}

export const HOW_IT_WORKS: HowItWorksItem[] = [
  {
    step: 'Step 01',
    title: 'Donate Surplus Food',
    description:
      'Restaurants, hotels, and events post surplus dishes with portion counts, photos, and ideal pickup deadlines in under a minute.',
    highlight: 'Smart food safety checklist',
    icon: 'plus',
  },
  {
    step: 'Step 02',
    title: 'Discover Available Donations',
    description:
      'Verified NGOs and community kitchens browse live nearby listings filtered by category, dietary profile, and distance.',
    highlight: 'Real-time radius matching',
    icon: 'search',
  },
  {
    step: 'Step 03',
    title: 'Claim and Arrange Pickup',
    description:
      'Reserve a donation with one confirmation, lock in your pickup slot, and receive clear collection notes from the kitchen.',
    highlight: 'Zero double-booking',
    icon: 'calendar',
  },
  {
    step: 'Step 04',
    title: 'Deliver Food to Communities',
    description:
      'Track pickup to drop-off and log meals served so every donor and partner can see their collective environmental impact.',
    highlight: 'Verifiable rescue receipts',
    icon: 'route',
  },
];

export type DonationCategory = 'All' | 'Prepared Meals' | 'Fresh Produce' | 'Bakery' | 'Event Surplus';

export interface DonationListing {
  id: string;
  title: string;
  donor: string;
  quantity: string;
  mealsEstimate: number;
  location: string;
  distance: string;
  deadline: string;
  category: Exclude<DonationCategory, 'All'>;
  status: 'Available' | 'Pickup Soon' | 'Reserved';
  image: string;
  notes: string;
  dietary: string;
}

export const SAMPLE_DONATIONS: DonationListing[] = [
  {
    id: 'nl-101',
    title: 'Herb-Roasted Vegetable Trays & Rice',
    donor: 'Emerald Courtyard Bistro',
    quantity: '18 kg · 4 insulated trays',
    mealsEstimate: 55,
    location: 'Downtown Arts District',
    distance: '1.4 km away',
    deadline: 'Today, 9:30 PM',
    category: 'Prepared Meals',
    status: 'Available',
    image:
      'https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=900&q=80',
    notes: 'Prepared for an evening banquet, held continuously above 60°C. Bring insulated carrier if possible.',
    dietary: 'Vegan · Gluten-Free',
  },
  {
    id: 'nl-102',
    title: 'Orchard Harvest Produce Crates',
    donor: 'Greenfield Market Collective',
    quantity: '42 kg · 6 wooden crates',
    mealsEstimate: 90,
    location: 'Westside Farmers Row',
    distance: '2.8 km away',
    deadline: 'Today, 10:15 PM',
    category: 'Fresh Produce',
    status: 'Available',
    image:
      'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=900&q=80',
    notes: 'Heirloom tomatoes, leafy greens, carrots, and bananas surplus from morning wholesale delivery.',
    dietary: 'Raw · Organic',
  },
  {
    id: 'nl-103',
    title: 'Artisan Sourdough & Pastry Assortment',
    donor: 'Golden Crust Hearth Bakery',
    quantity: '68 loaves & rolls',
    mealsEstimate: 70,
    location: 'Harbor Promenade',
    distance: '3.2 km away',
    deadline: 'Today, 8:45 PM',
    category: 'Bakery',
    status: 'Pickup Soon',
    image:
      'https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=900&q=80',
    notes: 'Baked fresh this morning. Sealed paper sacks ready for quick curbside pickup.',
    dietary: 'Vegetarian',
  },
  {
    id: 'nl-104',
    title: 'Conference Buffet — Hot Entrees & Salads',
    donor: 'Grand Pavilion Hotel',
    quantity: '34 kg · 8 covered pans',
    mealsEstimate: 110,
    location: 'Central Business Quarter',
    distance: '2.1 km away',
    deadline: 'Today, 9:00 PM',
    category: 'Event Surplus',
    status: 'Available',
    image:
      'https://images.unsplash.com/photo-1555244162-803834f70033?auto=format&fit=crop&w=900&q=80',
    notes: 'Unopened chafing pans from a daytime leadership summit. Loading dock access on East Lane.',
    dietary: 'Mixed · Clearly Labeled',
  },
  {
    id: 'nl-105',
    title: 'Seasonal Grain Bowls & Citrus Dressing',
    donor: 'Olive & Thyme Kitchen',
    quantity: '30 sealed portions',
    mealsEstimate: 30,
    location: 'University Square',
    distance: '1.9 km away',
    deadline: 'Tomorrow, 11:00 AM',
    category: 'Prepared Meals',
    status: 'Reserved',
    image:
      'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=900&q=80',
    notes: 'Individually boxed quinoa, roasted squash, greens, and vinaigrette kept refrigerated.',
    dietary: 'Vegetarian',
  },
  {
    id: 'nl-106',
    title: 'Fresh Berry, Herb & Leafy Green Boxes',
    donor: 'Veridian Grocers',
    quantity: '24 kg · 4 chilled boxes',
    mealsEstimate: 60,
    location: 'Northgate Terrace',
    distance: '4.0 km away',
    deadline: 'Today, 11:00 PM',
    category: 'Fresh Produce',
    status: 'Available',
    image:
      'https://images.unsplash.com/photo-1610348725531-843dff563e2c?auto=format&fit=crop&w=900&q=80',
    notes: 'Crisp salad greens, sweet peppers, herbs, and seasonal fruit ideal for community meal prep.',
    dietary: 'Vegan · Raw',
  },
];

export interface ImpactMetric {
  id: string;
  label: string;
  value: number;
  suffix: string;
  displayFormat: 'decimalM' | 'integer';
  subtitle: string;
  icon: 'utensils' | 'leaf' | 'users' | 'building';
}

export const IMPACT_METRICS: ImpactMetric[] = [
  {
    id: 'meals',
    label: 'Meals Delivered',
    value: 2.5,
    suffix: 'M+',
    displayFormat: 'decimalM',
    subtitle: 'Illustrative milestone target',
    icon: 'utensils',
  },
  {
    id: 'food',
    label: 'Kg Food Rescued',
    value: 1.2,
    suffix: 'M+',
    displayFormat: 'decimalM',
    subtitle: 'Illustrative surplus diverted',
    icon: 'leaf',
  },
  {
    id: 'ngos',
    label: 'NGO Partners',
    value: 500,
    suffix: '+',
    displayFormat: 'integer',
    subtitle: 'Illustrative community network',
    icon: 'users',
  },
  {
    id: 'donors',
    label: 'Donors Participating',
    value: 1200,
    suffix: '+',
    displayFormat: 'integer',
    subtitle: 'Illustrative kitchens & grocers',
    icon: 'building',
  },
];

export const IMPACT_TREND_DATA = [
  { month: 'Jan', meals: 120, saved: 58 },
  { month: 'Feb', meals: 148, saved: 71 },
  { month: 'Mar', meals: 176, saved: 84 },
  { month: 'Apr', meals: 205, saved: 99 },
  { month: 'May', meals: 238, saved: 114 },
  { month: 'Jun', meals: 268, saved: 130 },
  { month: 'Jul', meals: 294, saved: 142 },
  { month: 'Aug', meals: 332, saved: 161 },
];

export const IMPACT_BREAKDOWN = [
  { label: 'Prepared Kitchen Meals', pct: 46, color: '#E5C66A' },
  { label: 'Fresh Produce & Harvest', pct: 28, color: '#47884C' },
  { label: 'Artisan Bakery Surplus', pct: 16, color: '#F5D98C' },
  { label: 'Hotel & Event Banquets', pct: 10, color: '#246232' },
];

export interface RoleCard {
  id: string;
  tag: string;
  title: string;
  description: string;
  perks: string[];
  cta: string;
  accent: 'gold' | 'emerald' | 'ivory';
  icon: 'chef' | 'heart' | 'truck';
}

export const MOVEMENT_ROLES: RoleCard[] = [
  {
    id: 'donors',
    tag: 'Hospitality & Retail',
    title: 'Restaurants & Food Donors',
    description:
      'Turn daily end-of-service surplus into dignified meals while tracking waste reduction and ESG impact effortlessly.',
    perks: ['60-second surplus posting', 'Automated donation summaries', 'Verified pickup partners'],
    cta: 'Become a Food Donor',
    accent: 'gold',
    icon: 'chef',
  },
  {
    id: 'ngos',
    tag: 'Community Relief',
    title: 'NGOs & Charitable Trusts',
    description:
      'Secure reliable, nutritious food donations from nearby kitchens with clear dietary labels and scheduled handoffs.',
    perks: ['Live nearby donation alerts', 'Filter by volume & food type', 'Streamlined volunteer coordination'],
    cta: 'Register Your NGO',
    accent: 'emerald',
    icon: 'heart',
  },
  {
    id: 'delivery',
    tag: 'Last-Mile Heroes',
    title: 'Delivery Partners',
    description:
      'Bridge the crucial gap between surplus kitchens and communities by driving optimized short-window rescue routes.',
    perks: ['Flexible evening & morning shifts', 'Clear pickup & drop-off cues', 'Community impact tracking'],
    cta: 'Join as a Courier',
    accent: 'ivory',
    icon: 'truck',
  },
];

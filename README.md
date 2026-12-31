# 🌿 NourishLoop — Smart Food Rescue & Redistribution Platform

**Rescue Food. Restore Hope. Reduce Waste.**

NourishLoop is a smart food rescue and redistribution platform designed to bridge the gap between surplus food providers and communities in need. It connects restaurants, hotels, supermarkets and catering services with NGOs, charitable trusts and delivery partners to facilitate timely food redistribution.

## 🎯 Problem Statement

Large quantities of edible food are wasted every day while many communities struggle with food insecurity. Existing food donation processes often lack real-time coordination, reliable verification, efficient transportation and transparent tracking.

NourishLoop aims to address these challenges through a centralized digital platform.

## 💡 Proposed Solution

NourishLoop enables food donors to publish surplus food donations, NGOs to discover and claim available food, and delivery partners to coordinate transportation before the collection deadline.

## ✨ Key Features

### Food Donors
- Create and manage food donations.
- Specify food quantity, preparation time and collection deadlines.
- Monitor donation claims and pickup status.
- Track donation history and social impact.

### NGOs and Charitable Organizations
- Discover available food donations.
- Search and filter donations.
- Claim eligible food donations.
- Track pickup and delivery status.

### Delivery Partners
- Discover available delivery assignments.
- Coordinate food pickup and transportation.
- Update delivery status.
- Maintain delivery history.

### Admin
- Verify donors and NGOs.
- Manage platform users.
- Monitor donations and deliveries.
- Review platform activity and analytics.

## 🎨 Premium 3D User Experience

NourishLoop combines modern web technologies with immersive visual storytelling.

- Cinematic 3D backgrounds.
- Scroll-triggered animations.
- Interactive cursor-responsive elements.
- Magnetic button interactions.
- Dynamic parallax effects.
- Interactive donation cards.
- Responsive user interfaces.
- Luxury Emerald Green and Champagne Gold design system.

## 🛠️ Technology Stack

| Category | Technology |
|---|---|
| Frontend | React, TypeScript, Vite |
| Styling | Tailwind CSS |
| 3D Graphics | Three.js, React Three Fiber |
| Animation | GSAP, ScrollTrigger, Motion |
| 3D Choreography | Theatre.js |
| Backend | FastAPI |
| Database | MySQL |
| Authentication | JWT |
| Real-time Communication | WebSockets, Redis |
| Version Control | Git, GitHub |

## 🔄 Platform Workflow

1. A food donor publishes a surplus food donation.
2. Verified NGOs discover eligible donations.
3. An NGO claims an available donation.
4. Pickup is coordinated through self-collection or a delivery partner.
5. Food is transported to the receiving organization.
6. Receipt is confirmed and the donation is marked as completed.
7. Impact statistics are updated.

## 🏗️ System Architecture

```mermaid
flowchart TD
    A[Food Donor] --> E[React Frontend]
    B[NGO] --> E
    C[Delivery Partner] --> E
    D[Admin] --> E
    E --> F[FastAPI Backend]
    F --> G[(MySQL Database)]
    F --> H[Authentication and Authorization]
    F --> I[Notification Service]
    F --> J[Donation and Delivery Management]
```

## 🔐 Security and Reliability Goals

- Role-based access control.
- Secure password hashing.
- JWT-based authentication.
- Organization verification.
- Input validation.
- Prevention of duplicate donation claims.
- Donation expiry management.
- Secure database communication.
- Food preparation and storage information tracking.

## 🚀 Getting Started

### Clone the Repository

```bash
git clone https://github.com/sampathsahit/NourishLoop-Smart-Food-Rescue-Redistribution-Platform.git
```

### Navigate to the Project

```bash
cd NourishLoop-Smart-Food-Rescue-Redistribution-Platform
```

### Install Frontend Dependencies

```bash
npm install
```

### Run the Development Server

```bash
npm run dev
```

Backend setup instructions will be added according to the final backend implementation.

## 🔮 Future Enhancements

- AI-powered food demand prediction.
- Intelligent donor-to-NGO matching.
- Location-based donation recommendations.
- Delivery route optimization.
- Automated donation expiry alerts.
- Real-time delivery tracking.
- Advanced impact analytics.
- Food waste and carbon emission reduction estimates.
- Mobile application support.

## 📊 Expected Social Impact

NourishLoop aims to:

- Reduce avoidable food waste.
- Improve access to surplus food.
- Strengthen collaboration between food businesses and NGOs.
- Enable faster and more transparent food redistribution.
- Promote sustainable and responsible food consumption.

## 📌 Project Status

🚧 Under Active Development

The platform is being developed with a focus on immersive frontend design, scalable backend architecture, secure donation management and real-world social impact.

---

**NourishLoop — Because every meal deserves a second chance.**

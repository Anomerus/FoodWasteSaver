<script setup>
import { useRouter } from 'vue-router'

const router = useRouter()
const isLoggedIn = !!localStorage.getItem('user')

const goToMap = () => {
  router.push('/map')
}

const goToLogin = () => {
  router.push('/auth')
}
</script>

<template>
  <div class="landing-container">
    <div class="hero-section">
      <h1 class="title">Save Food.<br><span class="highlight">Save the Planet.</span></h1>
      <p class="subtitle">
        Join our community! Discover delicious offers from restaurants nearby, at a fraction of the price, and help combat food waste.
      </p>
      
      <div class="action-buttons">
        <button @click="goToMap" class="btn-primary">View Offer Map</button>
        <button v-if="!isLoggedIn" @click="goToLogin" class="btn-secondary">Log In</button>
      </div>
    </div>

    <div class="features-section">
      <div class="feature-card">
        <h3>For Food Lovers</h3>
        <p>You'll find delicious food at reduced prices, saved just before closing.</p>
      </div>
      <div class="feature-card">
        <h3>For Stores</h3>
        <p>Reduce financial losses and attract new customers by selling daily surplus.</p>
      </div>
      <div class="feature-card">
        <h3>For the Environment</h3>
        <p>Every saved portion means fewer CO2 emissions. Be the hero of the planet!</p>
      </div>
    </div>
  </div>
</template>

<style scoped>
.landing-container {
  max-width: 1000px;
  margin: 0 auto;
  padding: 40px 20px;
  text-align: center;
}

.hero-section {
  padding: 60px 0;
}

.title {
  font-size: 3.5rem;
  font-weight: 800;
  margin-bottom: 20px;
  line-height: 1.2;
}

.highlight {
  color: #42b883;
}

.subtitle {
  font-size: 1.2rem;
  color: #aaa;
  max-width: 600px;
  margin: 0 auto 40px auto;
  line-height: 1.6;
}

.action-buttons {
  display: flex;
  gap: 20px;
  justify-content: center;
}

.btn-primary, .btn-secondary {
  padding: 15px 30px;
  font-size: 1.1rem;
  font-weight: bold;
  border-radius: 50px; /* Butoane rotunjite modern */
  cursor: pointer;
  transition: transform 0.2s, box-shadow 0.2s;
  border: none;
}

.btn-primary {
  background-color: #42b883;
  color: #1a1a1a;
}

.btn-primary:hover {
  transform: translateY(-2px);
  box-shadow: 0 6px 15px rgba(66, 184, 131, 0.4);
}

.btn-secondary {
  background-color: #333;
  color: #fff;
  border: 1px solid #555;
}

.btn-secondary:hover {
  background-color: #444;
  transform: translateY(-2px);
}

.features-section {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
  gap: 30px;
  margin-top: 60px;
}

.feature-card {
  background: #2a2a2a;
  padding: 30px;
  border-radius: 12px;
  border: 1px solid #333;
  text-align: left;
  transition: transform 0.3s;
}

.feature-card:hover {
  transform: translateY(-5px);
  border-color: #42b883;
}

.feature-card h3 {
  color: #42b883;
  margin-top: 0;
}

.feature-card p {
  color: #bbb;
  line-height: 1.5;
}
</style>
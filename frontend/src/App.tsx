import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './auth/AuthProvider'
import Layout from './components/Layout'
import Home from './pages/home'
import Discover from './pages/discover'
import SellerProfile from './pages/seller-profile'
import ProductPage from './pages/product'
import QrInfoPage from './pages/qr'
import HowItWorks from './pages/how-it-works'
import ForSellers from './pages/for-sellers'
import About from './pages/about'
import SignIn from './pages/auth/sign-in'
import CreateAccount from './pages/auth/create-account'
import ForgotPassword from './pages/auth/forgot-password'
import ConsumerAccount from './pages/consumer/account'
import SellerWorkspace from './pages/seller/workspace'
import AdminReview from './pages/admin/review'
import './App.css'

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<Home />} />
            <Route path="/discover" element={<Discover />} />
            <Route path="/sellers/:sellerId" element={<SellerProfile />} />
            <Route path="/products/:sellerId/:slug" element={<ProductPage />} />
            <Route path="/qr/:codeId" element={<QrInfoPage />} />
            <Route path="/how-it-works" element={<HowItWorks />} />
            <Route path="/for-sellers" element={<ForSellers />} />
            <Route path="/about" element={<About />} />
            <Route path="/getting-started" element={<Navigate to="/how-it-works" replace />} />
            <Route path="/sign-in" element={<SignIn />} />
            <Route path="/create-account" element={<CreateAccount />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/account" element={<ConsumerAccount />} />
            <Route path="/seller" element={<SellerWorkspace />} />
            <Route path="/admin" element={<AdminReview />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}

export default App

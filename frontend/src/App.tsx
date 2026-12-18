import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import Layout from "./components/Layout";
import HomePage from "./pages/HomePage";
import RecommendPage from "./pages/RecommendPage";
import ModelsPage from "./pages/ModelsPage";
import RobustnessPage from "./pages/RobustnessPage";
import DatasetPage from "./pages/DatasetPage";
import AboutPage from "./pages/AboutPage";

export default function App() {
  return (
    <BrowserRouter>
      <Layout>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/recommend" element={<RecommendPage />} />
          <Route path="/models" element={<ModelsPage />} />
          <Route path="/robustness" element={<RobustnessPage />} />
          <Route path="/dataset" element={<DatasetPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Layout>
    </BrowserRouter>
  );
}

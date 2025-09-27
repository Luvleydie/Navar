import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import './styles/main.scss';
import { lazy, Suspense, Component } from 'react';
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Orders = lazy(() => import('./pages/Orders'));
const Products = lazy(() => import('./pages/Products'));
const Labels = lazy(() => import('./pages/Labels'));
const Home = lazy(() => import('./pages/Home'));
const Login = lazy(() => import('./pages/Login'));
const Register = lazy(() => import('./pages/Register'));
const Profile = lazy(() => import('./pages/Profile'));
const Charts = lazy(() => import('./pages/Charts'));
const Forgot = lazy(() => import('./pages/Forgot'));
const Reset = lazy(() => import('./pages/Reset'));
import AuthProvider from './auth/AuthContext';
import useAuth from './auth/useAuth';
import UndoProvider from './undo/UndoContext';
import Layout from './components/Layout';
import { ToastProvider } from './components/Toast';

function Private({ children }){
  const auth = useAuth();
  if (!auth.token) return <Navigate to="/login" replace />;
  return children;
}

class ErrorBoundary extends Component {
  constructor(props){
    super(props); this.state = { error:null };
  }
  static getDerivedStateFromError(error){ return { error }; }
  componentDidCatch(error, info){ if(import.meta.env.DEV){ console.error('[ErrorBoundary]', error, info); } }
  render(){
    if(this.state.error){
      return (
        <div style={{padding:32, maxWidth:680, margin:'40px auto', background:'var(--surface)', border:'1px solid var(--border)', borderRadius:20}}>
          <h2 style={{marginTop:0}}>Ocurrió un error inesperado</h2>
          <p style={{color:'var(--muted)'}}>Intenta recargar la página. Si persiste, comparte este mensaje con soporte.</p>
          <pre style={{whiteSpace:'pre-wrap', background:'#fff5f5', padding:12, borderRadius:12, fontSize:12, maxHeight:260, overflow:'auto'}}>{String(this.state.error?.message||this.state.error)}</pre>
          <button className="btn-solid" onClick={()=>{ this.setState({error:null}); location.reload(); }}>Recargar</button>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <UndoProvider>
          <ToastProvider>
            <Layout>
              <ErrorBoundary>
                <Suspense fallback={<div style={{padding:16}}>Cargando…</div>}>
                  <Routes>
                    <Route path="/" element={<Home />} />
                    <Route path="/dashboard" element={<Private><Dashboard /></Private>} />
                    <Route path="/orders" element={<Private><Orders /></Private>} />
                    <Route path="/products" element={<Private><Products /></Private>} />
                    <Route path="/profile" element={<Private><Profile /></Private>} />
                    <Route path="/login" element={<Login />} />
                    <Route path="/register" element={<Register />} />
                    <Route path="/forgot" element={<Forgot />} />
                    <Route path="/reset" element={<Reset />} />
                    <Route path="/labels" element={<Private><Labels /></Private>} />
                    <Route path="/charts" element={<Private><Charts /></Private>} />
                    <Route path="*" element={<Navigate to="/" />} />
                  </Routes>
                </Suspense>
              </ErrorBoundary>
            </Layout>
          </ToastProvider>
        </UndoProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}


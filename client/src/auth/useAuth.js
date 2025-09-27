import { useContext } from 'react';
import AuthContext from './_ctx';
export default function useAuth(){ return useContext(AuthContext); }

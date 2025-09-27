import { createContext } from 'react';

// Contexto principal para Undo
const UndoCtx = createContext({ push: ()=>{}, available:false, perform: async()=>{} });
export default UndoCtx;

import { createContext } from 'react';

const UndoCtx = createContext({ push: ()=>{}, available:false, perform: async()=>{} });
export default UndoCtx;

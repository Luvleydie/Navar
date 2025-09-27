import { useContext } from 'react';
import UndoCtx from './ctx';

export function useUndo(){
	return useContext(UndoCtx);
}

export default useUndo;

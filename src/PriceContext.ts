import { createContext, useContext } from "react";
import { PriceDisplay } from "./priceDisplay";
export const PriceContext = createContext(new PriceDisplay());
export const usePriceDisplay = () => useContext(PriceContext);

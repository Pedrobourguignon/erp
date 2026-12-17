"use client";

import { useCallback, useRef } from "react";

/**
 * Um envio por vez. O `isPending` da mutation só liga depois das conferências
 * feitas antes dela, e nesse intervalo um clique duplo registrava a venda duas
 * vezes. `submit` devolve `true` quando concluiu: aí não reabre, porque a tela
 * ainda está saindo.
 */
export function useSubmitOnce<T>(submit: (data: T) => Promise<boolean>) {
  const running = useRef(false);
  const latest = useRef(submit);
  latest.current = submit;

  return useCallback(async (data: T) => {
    if (running.current) {return;}
    running.current = true;
    let finished = false;
    try {
      finished = await latest.current(data);
    } finally {
      running.current = finished;
    }
  }, []);
}

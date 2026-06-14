import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';

export default function Splash({ onFinish }: { onFinish: () => void }) {
  const [isVisible, setIsVisible] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      setIsVisible(false);
      setTimeout(onFinish, 600); // Wait for exit animation
    }, 2200);
    return () => clearTimeout(timer);
  }, [onFinish]);

  // Framer Motion variants
  const barVariants = {
    hidden: { height: 0, opacity: 0 },
    visible: (i: number) => ({
      height: 24 + i * 12,
      opacity: 1,
      transition: {
        delay: 0.2 + i * 0.1,
        type: "spring",
        stiffness: 300,
        damping: 24
      }
    })
  };

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.05 }}
          transition={{ duration: 0.5, ease: "easeInOut" }}
          className="fixed inset-0 bg-slate-900 flex flex-col items-center justify-center z-[100]"
        >
          <div className="flex flex-col items-center">
            
            {/* Logo Container */}
            <motion.div 
               initial={{ scale: 0.8, opacity: 0, rotate: -10 }}
               animate={{ scale: 1, opacity: 1, rotate: 0 }}
               transition={{ type: "spring", bounce: 0.5, duration: 1 }}
               className="relative w-24 h-24 bg-gradient-to-br from-indigo-500 to-indigo-600 rounded-[28px] shadow-[0_0_40px_rgba(99,102,241,0.4)] flex items-end justify-center gap-2 p-5 mb-8 overflow-hidden"
            >
              {/* Inner animated shapes simulating a schedule / bar chart */}
              <motion.div custom={0} variants={barVariants} initial="hidden" animate="visible" className="w-3 bg-white/90 rounded-sm origin-bottom" />
              <motion.div custom={2} variants={barVariants} initial="hidden" animate="visible" className="w-3 bg-white rounded-sm origin-bottom" />
              <motion.div custom={1} variants={barVariants} initial="hidden" animate="visible" className="w-3 bg-indigo-200 rounded-sm origin-bottom" />
              
              {/* Overlay highlight */}
              <div className="absolute inset-0 bg-gradient-to-tr from-white/0 to-white/20 rounded-[28px]"></div>
            </motion.div>

            {/* Typography */}
            <motion.h1 
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.8, duration: 0.5, ease: "easeOut" }}
              className="text-4xl font-extrabold text-white tracking-tight"
            >
              Мастер График
            </motion.h1>

            <motion.div
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: "40px", opacity: 1 }}
              transition={{ delay: 1.1, duration: 0.6 }}
              className="h-1 bg-indigo-500 rounded-full mt-4 mb-3"
            />

            <motion.p
              initial={{ y: 10, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 1.2, duration: 0.5 }}
              className="text-slate-400 font-medium tracking-wide uppercase text-xs"
            >
              Планирование & Контроль
            </motion.p>

          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

'use client'
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabaseClient'

export default function Home() {
  const [stores, setStores] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    const fetchStores = async () => {
      // Aici facem cererea către Supabase
      let { data, error } = await supabase
        .from('stores')
        .select('*')
      
      if (error) {
        console.error('Eroare:', error)
        // @ts-ignore
        setError(error.message)
      } else {
        setStores(data || [])
      }
      setLoading(false)
    }

    fetchStores()
  }, [])

  return (
    <div className="flex min-h-screen flex-col items-center justify-center p-24">
      <h1 className="text-4xl font-bold mb-8">FoodWasteSaver 1.0</h1>
      
      {loading && <p>Se încarcă magazinele...</p>}
      
      {error && <div className="text-red-500">Eroare: {error}</div>}

      {!loading && !error && stores.length === 0 && (
        <p className="text-yellow-500">Nu există magazine încă. (Baza de date e goală, dar conectată!)</p>
      )}

      <ul>
        {stores.map((store) => (
          <li key={store.id} className="border p-4 mb-2 rounded">
            {store.name} - {store.address}
          </li>
        ))}
      </ul>
    </div>
  )
}
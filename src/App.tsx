
import { type FormEvent, useEffect, useMemo, useState } from 'react'
import './App.css'

type MovementType = 'entrada' | 'salida'

type Product = {
  id: string
  name: string
  sku: string
  category: string
  supplier: string
  price: number
  stock: number
  minStock: number
  createdAt: string
}

type StockMovement = {
  id: string
  productId: string
  productName: string
  type: MovementType
  quantity: number
  note: string
  createdAt: string
}

const PRODUCTS_STORAGE_KEY = 'crm.inventory.products.v1'
const MOVEMENTS_STORAGE_KEY = 'crm.inventory.movements.v1'

const seedProducts: Product[] = [
  {
    id: 'prod-1',
    name: 'Laptop Pro 14"',
    sku: 'LP-14-001',
    category: 'Tecnología',
    supplier: 'Tech Import',
    price: 1299,
    stock: 8,
    minStock: 3,
    createdAt: new Date().toISOString(),
  },
  {
    id: 'prod-2',
    name: 'Mouse Inalámbrico',
    sku: 'MS-002',
    category: 'Accesorios',
    supplier: 'OfiMarket',
    price: 24.9,
    stock: 20,
    minStock: 8,
    createdAt: new Date().toISOString(),
  },
  {
    id: 'prod-3',
    name: 'Silla Ergonómica',
    sku: 'CH-ERG-15',
    category: 'Mobiliario',
    supplier: 'Muebles Pro',
    price: 189,
    stock: 4,
    minStock: 5,
    createdAt: new Date().toISOString(),
  },
]

const createId = () => {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID()
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`
}

const getStoredData = <T,>(key: string, fallback: T): T => {
  if (typeof window === 'undefined') {
    return fallback
  }

  try {
    const raw = window.localStorage.getItem(key)
    if (!raw) {
      return fallback
    }
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

const formatCurrency = (amount: number) =>
  new Intl.NumberFormat('es-ES', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 2,
  }).format(amount)

const formatDate = (isoDate: string) =>
  new Intl.DateTimeFormat('es-ES', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(new Date(isoDate))

function App() {
  const [products, setProducts] = useState<Product[]>(() =>
    getStoredData(PRODUCTS_STORAGE_KEY, seedProducts),
  )
  const [movements, setMovements] = useState<StockMovement[]>(() =>
    getStoredData(MOVEMENTS_STORAGE_KEY, []),
  )
  const [search, setSearch] = useState('')
  const [onlyLowStock, setOnlyLowStock] = useState(false)
  const [message, setMessage] = useState('')

  const [productForm, setProductForm] = useState({
    name: '',
    sku: '',
    category: '',
    supplier: '',
    price: '',
    stock: '',
    minStock: '',
  })

  const [movementForm, setMovementForm] = useState<{
    productId: string
    type: MovementType
    quantity: string
    note: string
  }>({
    productId: '',
    type: 'entrada',
    quantity: '',
    note: '',
  })

  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(PRODUCTS_STORAGE_KEY, JSON.stringify(products))
    }
  }, [products])

  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(MOVEMENTS_STORAGE_KEY, JSON.stringify(movements))
    }
  }, [movements])

  useEffect(() => {
    if (!movementForm.productId && products.length > 0) {
      setMovementForm((prev) => ({
        ...prev,
        productId: products[0].id,
      }))
    }
  }, [products, movementForm.productId])

  const filteredProducts = useMemo(() => {
    return products.filter((item) => {
      const matchesSearch =
        item.name.toLowerCase().includes(search.toLowerCase()) ||
        item.sku.toLowerCase().includes(search.toLowerCase()) ||
        item.category.toLowerCase().includes(search.toLowerCase())
      const matchesStockFilter = onlyLowStock ? item.stock <= item.minStock : true
      return matchesSearch && matchesStockFilter
    })
  }, [products, search, onlyLowStock])

  const lowStockCount = useMemo(
    () => products.filter((item) => item.stock <= item.minStock).length,
    [products],
  )

  const inventoryValue = useMemo(
    () => products.reduce((total, item) => total + item.stock * item.price, 0),
    [products],
  )

  const todayMovements = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10)
    return movements.filter((movement) => movement.createdAt.startsWith(today)).length
  }, [movements])

  const recentMovements = useMemo(() => movements.slice(0, 6), [movements])

  const handleProductSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const name = productForm.name.trim()
    const sku = productForm.sku.trim()
    const category = productForm.category.trim()
    const supplier = productForm.supplier.trim()
    const price = Number(productForm.price)
    const stock = Number(productForm.stock)
    const minStock = Number(productForm.minStock)

    if (!name || !sku || !category || !supplier) {
      setMessage('Completa todos los campos del producto.')
      return
    }

    if ([price, stock, minStock].some((value) => Number.isNaN(value))) {
      setMessage('Precio, stock y mínimo deben ser números válidos.')
      return
    }

    if (price < 0 || stock < 0 || minStock < 0) {
      setMessage('No se permiten valores negativos.')
      return
    }

    const skuExists = products.some(
      (item) => item.sku.toLowerCase() === sku.toLowerCase(),
    )
    if (skuExists) {
      setMessage('Ya existe un producto con ese SKU.')
      return
    }

    const newProduct: Product = {
      id: createId(),
      name,
      sku,
      category,
      supplier,
      price,
      stock,
      minStock,
      createdAt: new Date().toISOString(),
    }

    setProducts((prev) => [newProduct, ...prev])
    setProductForm({
      name: '',
      sku: '',
      category: '',
      supplier: '',
      price: '',
      stock: '',
      minStock: '',
    })
    setMessage(`Producto "${name}" agregado.`)
  }

  const handleMovementSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const quantity = Number(movementForm.quantity)
    const note = movementForm.note.trim()
    const product = products.find((item) => item.id === movementForm.productId)

    if (!product) {
      setMessage('Selecciona un producto válido.')
      return
    }

    if (Number.isNaN(quantity) || quantity <= 0) {
      setMessage('La cantidad debe ser un número mayor a 0.')
      return
    }

    if (movementForm.type === 'salida' && product.stock < quantity) {
      setMessage('No hay stock suficiente para registrar la salida.')
      return
    }

    setProducts((prev) =>
      prev.map((item) => {
        if (item.id !== movementForm.productId) {
          return item
        }

        const nextStock =
          movementForm.type === 'entrada'
            ? item.stock + quantity
            : item.stock - quantity

        return {
          ...item,
          stock: nextStock,
        }
      }),
    )

    const movement: StockMovement = {
      id: createId(),
      productId: movementForm.productId,
      productName: product.name,
      type: movementForm.type,
      quantity,
      note,
      createdAt: new Date().toISOString(),
    }

    setMovements((prev) => [movement, ...prev])
    setMovementForm((prev) => ({
      ...prev,
      quantity: '',
      note: '',
    }))
    setMessage('Movimiento registrado correctamente.')
  }

  const handleDeleteProduct = (productId: string) => {
    const product = products.find((item) => item.id === productId)
    if (!product) {
      return
    }

    const isConfirmed = window.confirm(
      `¿Eliminar "${product.name}" del inventario?`,
    )
    if (!isConfirmed) {
      return
    }

    setProducts((prev) => prev.filter((item) => item.id !== productId))
    setMovements((prev) => prev.filter((item) => item.productId !== productId))
    setMessage(`Producto "${product.name}" eliminado.`)
  }

  const handleResetDemo = () => {
    const isConfirmed = window.confirm(
      '¿Restablecer el CRM a los datos iniciales de demo?',
    )
    if (!isConfirmed) {
      return
    }

    setProducts(seedProducts)
    setMovements([])
    setSearch('')
    setOnlyLowStock(false)
    setMessage('Datos restablecidos.')
  }

  return (
    <div className="crm">
      <header className="crm__header">
        <p className="crm__eyebrow">Proyecto CRM</p>
        <h1>Control de Inventarios</h1>
        <p>
          Gestiona productos, proveedores y movimientos de stock en una sola
          vista.
        </p>
      </header>

      {message ? <p className="crm__message">{message}</p> : null}

      <section className="crm__stats">
        <article className="stat-card">
          <span>Productos</span>
          <strong>{products.length}</strong>
        </article>
        <article className="stat-card">
          <span>Valor inventario</span>
          <strong>{formatCurrency(inventoryValue)}</strong>
        </article>
        <article className="stat-card">
          <span>Stock bajo</span>
          <strong>{lowStockCount}</strong>
        </article>
        <article className="stat-card">
          <span>Movimientos hoy</span>
          <strong>{todayMovements}</strong>
        </article>
      </section>

      <section className="crm__grid">
        <article className="panel">
          <div className="panel__heading">
            <h2>Nuevo producto</h2>
          </div>
          <form className="form" onSubmit={handleProductSubmit}>
            <div className="form__row">
              <label>
                Nombre
                <input
                  value={productForm.name}
                  onChange={(event) =>
                    setProductForm((prev) => ({
                      ...prev,
                      name: event.target.value,
                    }))
                  }
                  placeholder="Ej: Monitor 27 pulgadas"
                />
              </label>
              <label>
                SKU
                <input
                  value={productForm.sku}
                  onChange={(event) =>
                    setProductForm((prev) => ({
                      ...prev,
                      sku: event.target.value,
                    }))
                  }
                  placeholder="Ej: MON-27-001"
                />
              </label>
            </div>

            <div className="form__row">
              <label>
                Categoría
                <input
                  value={productForm.category}
                  onChange={(event) =>
                    setProductForm((prev) => ({
                      ...prev,
                      category: event.target.value,
                    }))
                  }
                  placeholder="Ej: Tecnología"
                />
              </label>
              <label>
                Proveedor
                <input
                  value={productForm.supplier}
                  onChange={(event) =>
                    setProductForm((prev) => ({
                      ...prev,
                      supplier: event.target.value,
                    }))
                  }
                  placeholder="Ej: Distribuciones Norte"
                />
              </label>
            </div>

            <div className="form__row">
              <label>
                Precio (€)
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={productForm.price}
                  onChange={(event) =>
                    setProductForm((prev) => ({
                      ...prev,
                      price: event.target.value,
                    }))
                  }
                  placeholder="0.00"
                />
              </label>
              <label>
                Stock inicial
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={productForm.stock}
                  onChange={(event) =>
                    setProductForm((prev) => ({
                      ...prev,
                      stock: event.target.value,
                    }))
                  }
                  placeholder="0"
                />
              </label>
            </div>

            <label>
              Stock mínimo
              <input
                type="number"
                min="0"
                step="1"
                value={productForm.minStock}
                onChange={(event) =>
                  setProductForm((prev) => ({
                    ...prev,
                    minStock: event.target.value,
                  }))
                }
                placeholder="0"
              />
            </label>

            <button type="submit">Guardar producto</button>
          </form>
        </article>

        <article className="panel">
          <div className="panel__heading">
            <h2>Movimiento de stock</h2>
          </div>

          <form className="form" onSubmit={handleMovementSubmit}>
            <label>
              Producto
              <select
                value={movementForm.productId}
                onChange={(event) =>
                  setMovementForm((prev) => ({
                    ...prev,
                    productId: event.target.value,
                  }))
                }
              >
                {products.length === 0 ? (
                  <option value="">Sin productos</option>
                ) : (
                  products.map((product) => (
                    <option key={product.id} value={product.id}>
                      {product.name} ({product.stock} uds)
                    </option>
                  ))
                )}
              </select>
            </label>

            <div className="form__row">
              <label>
                Tipo
                <select
                  value={movementForm.type}
                  onChange={(event) =>
                    setMovementForm((prev) => ({
                      ...prev,
                      type: event.target.value as MovementType,
                    }))
                  }
                >
                  <option value="entrada">Entrada</option>
                  <option value="salida">Salida</option>
                </select>
              </label>

              <label>
                Cantidad
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={movementForm.quantity}
                  onChange={(event) =>
                    setMovementForm((prev) => ({
                      ...prev,
                      quantity: event.target.value,
                    }))
                  }
                  placeholder="0"
                />
              </label>
            </div>

            <label>
              Nota
              <textarea
                rows={3}
                value={movementForm.note}
                onChange={(event) =>
                  setMovementForm((prev) => ({
                    ...prev,
                    note: event.target.value,
                  }))
                }
                placeholder="Compra, venta, ajuste, devolución..."
              />
            </label>

            <button type="submit">Registrar movimiento</button>
          </form>

          <div className="history">
            <h3>Últimos movimientos</h3>
            {recentMovements.length === 0 ? (
              <p className="muted">Aún no hay movimientos registrados.</p>
            ) : (
              <ul>
                {recentMovements.map((movement) => (
                  <li key={movement.id}>
                    <div>
                      <strong>{movement.productName}</strong>
                      <span>{formatDate(movement.createdAt)}</span>
                    </div>
                    <span
                      className={
                        movement.type === 'entrada'
                          ? 'badge badge--in'
                          : 'badge badge--out'
                      }
                    >
                      {movement.type === 'entrada' ? '+' : '-'}
                      {movement.quantity}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </article>
      </section>

      <section className="panel">
        <div className="panel__top">
          <h2>Inventario</h2>
          <div className="inventory-controls">
            <input
              className="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar por nombre, SKU o categoría"
            />
            <label className="check">
              <input
                type="checkbox"
                checked={onlyLowStock}
                onChange={(event) => setOnlyLowStock(event.target.checked)}
              />
              Solo stock bajo
            </label>
            <button type="button" className="button--ghost" onClick={handleResetDemo}>
              Restablecer demo
            </button>
          </div>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Producto</th>
                <th>SKU</th>
                <th>Categoría</th>
                <th>Proveedor</th>
                <th>Precio</th>
                <th>Stock</th>
                <th>Estado</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {filteredProducts.length === 0 ? (
                <tr>
                  <td colSpan={8} className="empty">
                    Sin resultados para los filtros actuales.
                  </td>
                </tr>
              ) : (
                filteredProducts.map((product) => {
                  const isLow = product.stock <= product.minStock
                  return (
                    <tr key={product.id}>
                      <td>{product.name}</td>
                      <td>{product.sku}</td>
                      <td>{product.category}</td>
                      <td>{product.supplier}</td>
                      <td>{formatCurrency(product.price)}</td>
                      <td>
                        {product.stock} / min {product.minStock}
                      </td>
                      <td>
                        <span
                          className={isLow ? 'status status--warn' : 'status status--ok'}
                        >
                          {isLow ? 'Bajo' : 'OK'}
                        </span>
                      </td>
                      <td className="actions">
                        <button
                          type="button"
                          className="button--danger"
                          onClick={() => handleDeleteProduct(product.id)}
                        >
                          Eliminar
                        </button>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}

export default App
